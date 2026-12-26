export const ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '0x547F3bC1b2Ce29f626c371824a0f0b9d370742f1').trim().toLowerCase();
export const GATEWAY = 'rose-definite-hedgehog-155.mypinata.cloud';
export const CHAIN = '0xaa36a7';
export const MAX_BYTES = 50 * 1024 * 1024;
const version = '(string ipfsCID, bytes32 portfolioHash, uint256 createdAt, uint256 updatedAt, uint256 version)';
export const ABI = [
  'function createPortfolio(string _ipfsCID, bytes32 _portfolioHash)',
  'function updatePortfolio(string _ipfsCID, bytes32 _portfolioHash)',
  'function authorizeRecruiter(address recruiter)',
  'function revokeRecruiter(address recruiter)',
  'function isRecruiterAuthorized(address candidate,address recruiter) view returns (bool)',
  'function getPortfolio(address candidate) view returns (' + version + ')',
  'function getPortfolioHistory(address candidate) view returns (' + version + '[])',
  'function isPortfolioHashValid(address candidate,bytes32 fileHash) view returns (bool)',
  'function verifyPortfolio(address candidate,bytes32 fileHash) returns (bool)',
  'event PortfolioCreated(address indexed candidate,string ipfsCID,bytes32 portfolioHash)',
  'event PortfolioUpdated(address indexed candidate,uint256 indexed version,string ipfsCID,bytes32 portfolioHash)',
  'event PortfolioVerified(address indexed candidate,address indexed verifier,uint256 version,bytes32 submittedHash,bool matches)',
  'event RecruiterAuthorized(address indexed candidate,address indexed recruiter)',
  'event RecruiterRevoked(address indexed candidate,address indexed recruiter)'
];

export function uploadMessage(origin, account, digest, time) {
  return ['SecurePortfolio public IPFS upload', origin, 'Chain 11155111', ADDRESS, account, digest, String(time)].join('\n');
}
