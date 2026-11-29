// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

interface IUniswapV2Router {
    function WETH() external view returns (address);
    function swapExactETHForTokensSupportingFeeOnTransferTokens(
        uint256 amountOutMin, address[] calldata path, address to, uint256 deadline
    ) external payable;
    function swapExactTokensForETHSupportingFeeOnTransferTokens(
        uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, uint256 deadline
    ) external;
}

/**
 * Deployless honeypot simulator. Run it via eth_call with no `to` (contract
 * creation), msg.value = the buy amount, and a state override funding `from`.
 * The constructor buys the token for ETH then tries to sell it all back, all in
 * one transaction, and RETURNS the results via assembly (so eth_call yields them).
 * Uses the fee-on-transfer swap variants so taxed tokens don't just revert on buy.
 */
contract HoneypotSim {
    constructor(address router, address token) payable {
        IUniswapV2Router r = IUniswapV2Router(router);
        address weth = r.WETH();

        address[] memory buyPath = new address[](2);
        buyPath[0] = weth;
        buyPath[1] = token;

        bool buyOk;
        try r.swapExactETHForTokensSupportingFeeOnTransferTokens{value: msg.value}(
            0, buyPath, address(this), block.timestamp
        ) {
            buyOk = true;
        } catch {
            buyOk = false;
        }

        uint256 bought = IERC20(token).balanceOf(address(this));

        bool sellOk;
        uint256 recovered;
        if (buyOk && bought > 0) {
            IERC20(token).approve(router, type(uint256).max);
            address[] memory sellPath = new address[](2);
            sellPath[0] = token;
            sellPath[1] = weth;
            uint256 before = address(this).balance;
            try r.swapExactTokensForETHSupportingFeeOnTransferTokens(
                bought, 0, sellPath, address(this), block.timestamp
            ) {
                sellOk = true;
            } catch {
                sellOk = false;
            }
            uint256 afterBal = address(this).balance;
            recovered = afterBal > before ? afterBal - before : 0;
        }

        bytes memory out = abi.encode(msg.value, buyOk, bought, sellOk, recovered);
        assembly {
            return(add(out, 0x20), mload(out))
        }
    }
}
