// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

interface IWETH {
    function deposit() external payable;
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

/**
 * Deployless honeypot simulator for Uniswap V3 (SwapRouter02). Same idea as the V2
 * version: run via eth_call with no `to`, msg.value = buy amount, state override
 * funds `from`. Wraps native → tries common fee tiers to buy the token, then sells
 * it all back, measuring recovered WETH. Returns the SAME 5 ABI words as the V2 sim.
 */
contract HoneypotSimV3 {
    constructor(address router, address token, address weth) payable {
        IWETH(weth).deposit{value: msg.value}();
        IWETH(weth).approve(router, type(uint256).max);

        uint24[4] memory fees = [uint24(3000), 10000, 500, 100];
        uint256 bought;
        uint24 usedFee;
        bool buyOk;
        for (uint256 i = 0; i < fees.length; i++) {
            try ISwapRouter02(router).exactInputSingle(
                ISwapRouter02.ExactInputSingleParams(weth, token, fees[i], address(this), msg.value, 0, 0)
            ) returns (uint256 out) {
                if (out > 0) { bought = out; usedFee = fees[i]; buyOk = true; break; }
            } catch {}
        }

        bool sellOk;
        uint256 recovered;
        if (buyOk && bought > 0) {
            IERC20(token).approve(router, type(uint256).max);
            uint256 before = IWETH(weth).balanceOf(address(this));
            try ISwapRouter02(router).exactInputSingle(
                ISwapRouter02.ExactInputSingleParams(token, weth, usedFee, address(this), bought, 0, 0)
            ) returns (uint256) {
                sellOk = true;
            } catch {}
            uint256 afterBal = IWETH(weth).balanceOf(address(this));
            recovered = afterBal > before ? afterBal - before : 0;
        }

        bytes memory out2 = abi.encode(msg.value, buyOk, bought, sellOk, recovered);
        assembly { return(add(out2, 0x20), mload(out2)) }
    }
}
