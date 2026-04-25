# Lumina Auth System

## Overview

The `Lumina Auth System` is a centralized, secure, and highly configurable identity management service. Built entirely on Node.js, it acts as an **abstraction layer between downstream Client Applications and various Identity Providers (IdPs)**, standardizing both user-level and machine-to-machine (application-level) authentication flows.

By utilizing a stateless, JWT-based architecture and strict security constraints within a Node.js runtime, this system ensures scalable identity verification while abstracting compliance and cryptographic complexities away from individual product teams.

## Core Features

1. Identity & Access Management

* Multi-Vector Authentication: Supports standard credential-based login (Email/Password) and federated Social OAuth 2.0 / OIDC (Google, GitHub, Meta).

* Machine-to-Machine (M2M) Auth: Secures internal microservices and external third-party integrations via static API Keys or OAuth 2.0 Client Credentials grants.

* Just-In-Time (JIT) Provisioning: Automatically provisions internal user profiles upon successful first-time federated social login.

* Unified Identity Schema: Normalizes disparate user payloads from multiple social providers into a single, predictable identity schema for downstream applications.

2. Security Controls

* Account Linking: Prevents account takeover by requiring primary authentication verification when a social login attempts to use an email already registered in the system.

* Brute-Force Mitigation: Implements temporary 15-minute account lockouts following 5 consecutive failed authentication attempts.

* Password Policies: Enforces strict password complexity (min. 8 characters, uppercase, lowercase, number, special character).

* Rate Limiting: Enforces strict IP-based and Client-based rate limiting across all public-facing authentication endpoints.

3. Session & Token Management

* Stateless API: Operates statelessly using JSON Web Tokens (JWT) adhering to `RFC 7519`.

* Refresh Token Rotation: Employs short-lived Access Tokens (15 minutes) and long-lived Refresh Tokens (7 days) that are securely rotated upon use.

* Distributed Blocklisting: Integrates with centralized caching (e.g., Redis) to immediately invalidate tokens upon explicit logout or account deletion.

4. Compliance & Administration

* GDPR Ready: Built-in flows to handle "Right to Erasure" (account and PII deletion), including cascading token revocation and secure data scrubbing.

* Tenant-Specific Policies: Allows Administrators to dynamically configure allowed authentication vectors and policies on a per-Client-Application basis.

## System Actors

1. End User: Human users authenticating into a registered Client Application.
2. Client Application: Registered applications (web, mobile, or backend microservices) requesting identity or access tokens.
3. Identity Provider (IdP): External OAuth/OIDC providers (e.g., Google, GitHub).
4. Administrator: Internal privileged users managing client domain configurations and security policies.
