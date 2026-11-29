// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * A minimal, REAL honeypot token — documentation + grounding for the red-path
 * fixture. It is a normal ERC20 EXCEPT a sell is blocked: any transfer whose
 * recipient is the AMM `pair` reverts unless the sender is the owner. So a buyer
 * can receive tokens from the pair, but can never send them back to sell — exactly
 * what rugcheck's honeypot sim detects (buyOk=true, sellOk=false).
 *
 * This is here so the fixture's "SELL REVERTED" outcome maps to a real on-chain
 * behaviour, not an invented one. (Not deployed by this repo.)
 */
contract FixtureHoneypot {
    string public name = "Totally Legit Token";
    string public symbol = "SAFE";
    uint8 public decimals = 18;
    uint256 public totalSupply;
    address public owner;
    address public pair; // the DEX pair; selling = transfer TO this address
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    constructor() {
        owner = msg.sender;
        totalSupply = 1_000_000 ether;
        balanceOf[msg.sender] = totalSupply;
    }

    function setPair(address p) external {
        require(msg.sender == owner, "only owner");
        pair = p;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function _transfer(address from, address to, uint256 amount) internal {
        // THE HONEYPOT: selling (sending to the pair) is blocked for everyone but the owner.
        require(to != pair || from == owner, "cannot sell");
        require(balanceOf[from] >= amount, "balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 a = allowance[from][msg.sender];
        require(a >= amount, "allowance");
        if (a != type(uint256).max) allowance[from][msg.sender] = a - amount;
        _transfer(from, to, amount);
        return true;
    }
}
