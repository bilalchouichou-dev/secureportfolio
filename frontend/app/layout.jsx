import './style.css';
export const metadata = { title: 'SecurePortfolio', description: 'Encrypted candidate portfolios on Ethereum Sepolia' };
export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
