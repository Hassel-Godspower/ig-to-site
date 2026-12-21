"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "../ThemeToggle";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="gk-header">
      <div className="gk-container gk-header-inner">
        <Link href="/" className="gk-logo" aria-label="gòke home" onClick={close}>
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={32}
            height={32}
            className="gk-logo-img"
            priority
          />
          <span className="gk-logo-word">gòke</span>
        </Link>

        <nav className={`gk-nav${open ? " open" : ""}`} aria-label="Primary">
          <a href="/#from-social-to-web-app" onClick={close}>
            How it works
          </a>
          <a href="/#pricing" onClick={close}>
            Pricing
          </a>
          <a href="/#q-and-a" onClick={close}>
            Q&amp;A
          </a>
          <a href="/#who-builds-goke" onClick={close}>
            Who builds gòke
          </a>
          <a
            href="/#start-free"
            className="gk-nav-mobile-cta gk-btn gk-btn-primary"
            onClick={close}
          >
            Start free
          </a>
        </nav>

        <div className="gk-header-tools">
          <ThemeToggle />
          <button
            type="button"
            className="gk-nav-toggle"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
          <div className="gk-nav-actions">
            <a href="/#start-free" className="gk-btn gk-btn-primary">
              Start free
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
