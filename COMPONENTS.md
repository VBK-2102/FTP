# Components — DocShare (DocsenderB + DocsenderF)

This document lists the core components, their responsibilities, and where they live in the repository.

## Overview
- Purpose: Secure document transfer using steganography and optional blockchain-based verification.
- Main pieces: Backend server (DocsenderB) and Frontend app (DocsenderF).

## Backend (DocsenderB)
- src/index.js — Primary Express server implementing API endpoints:
  - POST /api/documents — Upload documents and store metadata
  - GET /api/documents — List stored documents
  - POST /api/send — Create token link, generate steganographic images, email them (or return images)
  - GET /api/resolve?token= — Resolve a token into a download URL and metadata
  - GET /api/download/:id?token= — Stream file from GridFS with token checks
  - GET /api/verify?token= — Verify (and optionally store) the document hash on-chain
  - POST /api/transfer — Transfer on-chain document ownership
  - GET /api/health — Health check

- src/steganography.js — Server-side steganography utilities
  - LSB embedding/extraction routines
  - generateSplitSteganographicImages(token) → returns two images and token parts

- src/contract.js — Smart contract ABI and default contract address

- src/verify.js — Helper logic to verify and (if required) store doc hashes on-chain

- src/restore-hashes.js — Maintenance script to iterate DB links and ensure hashes are on-chain

- src/check-db.js — DB inspection utility (prints links collection records)

- Infrastructure (config via .env):
  - MongoDB (GridFS) for file storage
  - Nodemailer / SMTP for sending steganographic images
  - ethers.js for blockchain interactions (RPC_URL, PRIVATE_KEY, CONTRACT_ADDRESS)

## Frontend (DocsenderF)
- src/main.jsx — App routes and layout
- src/Leading.jsx — Landing / how-it-works UI
- src/sender.jsx — Sender UI (upload, stored docs, wallet integration, send flow)
- src/combiner.jsx — Receiver UI (upload 2 images, extract token, resolve, verify, download)
- src/steganography.js — Client-side extraction + image loader utilities
- src/components.jsx — UI primitives (Button, Card, Input, FileInput)
- src/WalletConfirmationModal.jsx — UI modal to confirm storing on-chain and sending
- src/config.js — API_BASE_URL configuration

## Datastore (Mongo + GridFS)
- `documents` collection — doc metadata: fileId, filename, category, description, docHashHex, createdAt
- `links` collection — token records: token, fileId, originalname, createdAt, expiresAt, used, docHashHex, receiverHashHex
- GridFS buckets — actual file binary: `docs.files`, `docs.chunks`

## Other
- Package scripts
  - DocsenderB: dev (nodemon), start (node)
  - DocsenderF: dev (vite), build, preview

---

This file is a reference for developers and admins to quickly locate responsibilities and top-level implementation points.
