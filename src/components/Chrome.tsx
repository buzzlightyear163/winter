import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { Wordmark } from "./Bits";
import { BRAND, FEATURES } from "../../shared/brand";
import { useSite } from "../lib/site";
import { short } from "../lib/format";

const X_FALLBACK = `https://x.com/${BRAND.x}`;

export function XIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18.2h1.7L6.3 3.7H4.5l13.3 16.5Z" />
    </svg>
  );
}

export function ConnectButton({ className = "" }: { className?: string }) {
  const { publicKey, disconnect, connected } = useWallet();
  const { openWallet } = useSite();
  if (connected && publicKey)
    return (
      <button className={`btn-connect on ${className}`} onClick={() => disconnect().catch(() => {})} title="Disconnect">
        <span className="dot" />
        {short(publicKey.toBase58(), 4)}
      </button>
    );
  return (
    <button className={`btn-connect ${className}`} onClick={openWallet}>
      Connect
    </button>
  );
}

export function Header() {
  const { config } = useSite();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const tokenHref = config?.ca ? `/c/${config.ca}` : "/#token";
  const links = (
    <>
      <NavLink to={tokenHref} className={() => "nav-a"}>
        ${BRAND.ticker}
      </NavLink>
      <NavLink to="/launch" className={({ isActive }) => `nav-a${isActive ? " on" : ""}`}>
        Launch
      </NavLink>
      <NavLink to="/live" className={({ isActive }) => `nav-a${isActive ? " on" : ""}`}>
        Explore
      </NavLink>
      <NavLink to="/verify" className={({ isActive }) => `nav-a${isActive ? " on" : ""}`}>
        Verify
      </NavLink>
      <NavLink to="/rewards" className={({ isActive }) => `nav-a${isActive ? " on" : ""}`}>
        {FEATURES.airdrops ? "Rewards" : "Treasury"}
      </NavLink>
      <NavLink to="/docs" className={({ isActive }) => `nav-a${isActive ? " on" : ""}`}>
        Docs
      </NavLink>
    </>
  );
  return (
    <header className={`hdr${scrolled ? " scrolled" : ""}`}>
      <div className="hdr-in">
        <Link to="/" className="brand" aria-label={`${BRAND.name} home`}>
          <Wordmark />
        </Link>
        <nav className="nav">{links}</nav>
        <div className="hdr-r">
          <a className="icon-btn" href={config?.x || X_FALLBACK} target="_blank" rel="noreferrer" aria-label={`${BRAND.name} on X`}>
            <XIcon />
          </a>
          <button className="icon-btn menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <ConnectButton />
        </div>
      </div>
      {open && <nav className="nav-mobile">{links}</nav>}
    </header>
  );
}

export function Footer() {
  const { config } = useSite();
  return (
    <footer className="ftr">
      <div className="ftr-in">
        <Link to="/rewards#receipts">Receipts</Link>
        <span>Built on Raydium LaunchLab</span>
        <a href={config?.x || X_FALLBACK} target="_blank" rel="noreferrer" className="ftr-x">
          <XIcon size={12} /> @{BRAND.x}
        </a>
        <span className="dim">Market data is third-party and provided as-is. Nothing here is financial advice.</span>
      </div>
    </footer>
  );
}
