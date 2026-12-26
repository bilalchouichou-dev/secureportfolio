// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SecurePortfolio {
    struct PortfolioVersion {
        string ipfsCID;
        bytes32 portfolioHash;
        uint256 createdAt;
        uint256 updatedAt;
        uint256 version;
    }

    // The candidate's wallet address identifies their portfolio.
    mapping(address => PortfolioVersion[]) private portfolioHistory;

    // Candidate address => recruiter address => permission.
    mapping(address => mapping(address => bool)) private authorizedRecruiters;

    event PortfolioCreated(
        address indexed candidate,
        string ipfsCID,
        bytes32 portfolioHash
    );

    event PortfolioUpdated(
        address indexed candidate,
        uint256 indexed version,
        string ipfsCID,
        bytes32 portfolioHash
    );

    event RecruiterAuthorized(
        address indexed candidate,
        address indexed recruiter
    );

    event RecruiterRevoked(
        address indexed candidate,
        address indexed recruiter
    );

    event PortfolioVerified(
        address indexed candidate,
        address indexed verifier,
        uint256 version,
        bytes32 submittedHash,
        bool matches
    );

    modifier portfolioExists(address candidate) {
        require(
            portfolioHistory[candidate].length > 0,
            "Portfolio not found"
        );
        _;
    }

    modifier canReadPortfolio(address candidate) {
        require(
            msg.sender == candidate ||
                authorizedRecruiters[candidate][msg.sender],
            "Recruiter not authorized"
        );
        _;
    }

    function createPortfolio(
        string calldata _ipfsCID,
        bytes32 _portfolioHash
    ) external {
        PortfolioVersion[] storage history = portfolioHistory[msg.sender];
        require(history.length == 0, "Portfolio already exists");
        require(bytes(_ipfsCID).length > 0, "Empty CID");

        history.push(PortfolioVersion({
            ipfsCID: _ipfsCID,
            portfolioHash: _portfolioHash,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            version: 1
        }));

        emit PortfolioCreated(msg.sender, _ipfsCID, _portfolioHash);
    }

    function updatePortfolio(
        string calldata _ipfsCID,
        bytes32 _portfolioHash
    ) external portfolioExists(msg.sender) {
        require(bytes(_ipfsCID).length > 0, "Empty CID");

        PortfolioVersion[] storage history = portfolioHistory[msg.sender];
        uint256 nextVersion = history.length + 1;

        history.push(PortfolioVersion({
            ipfsCID: _ipfsCID,
            portfolioHash: _portfolioHash,
            createdAt: history[0].createdAt,
            updatedAt: block.timestamp,
            version: nextVersion
        }));

        emit PortfolioUpdated(msg.sender, nextVersion, _ipfsCID, _portfolioHash);
    }

    function authorizeRecruiter(
        address recruiter
    ) external portfolioExists(msg.sender) {
        require(recruiter != address(0), "Invalid recruiter address");
        authorizedRecruiters[msg.sender][recruiter] = true;
        emit RecruiterAuthorized(msg.sender, recruiter);
    }

    function revokeRecruiter(
        address recruiter
    ) external portfolioExists(msg.sender) {
        authorizedRecruiters[msg.sender][recruiter] = false;
        emit RecruiterRevoked(msg.sender, recruiter);
    }

    function isRecruiterAuthorized(
        address candidate,
        address recruiter
    ) external view returns (bool) {
        return authorizedRecruiters[candidate][recruiter];
    }

    function getPortfolio(
        address candidate
    )
        external
        view
        portfolioExists(candidate)
        canReadPortfolio(candidate)
        returns (PortfolioVersion memory)
    {
        PortfolioVersion[] storage history = portfolioHistory[candidate];
        return history[history.length - 1];
    }

    function getPortfolioHistory(
        address candidate
    )
        external
        view
        portfolioExists(candidate)
        canReadPortfolio(candidate)
        returns (PortfolioVersion[] memory)
    {
        return portfolioHistory[candidate];
    }

    // Use this from the frontend for a read-only integrity check.
    function isPortfolioHashValid(
        address candidate,
        bytes32 fileHash
    )
        public
        view
        portfolioExists(candidate)
        canReadPortfolio(candidate)
        returns (bool)
    {
        PortfolioVersion[] storage history = portfolioHistory[candidate];
        return history[history.length - 1].portfolioHash == fileHash;
    }

    // Use this when you want a transaction recording the comparison result.
    function verifyPortfolio(
        address candidate,
        bytes32 fileHash
    ) external returns (bool matches) {
        matches = isPortfolioHashValid(candidate, fileHash);

        emit PortfolioVerified(
            candidate,
            msg.sender,
            portfolioHistory[candidate].length,
            fileHash,
            matches
        );
    }
}
