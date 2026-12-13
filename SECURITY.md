# Security policy / 安全政策

The application is a local desktop tool, not a multi-user network service. Keep it bound to 127.0.0.1; do not expose it through a reverse proxy, public port, or tunnel. The HTTP and WebSocket local-origin checks mitigate browser cross-origin attacks, but do not authenticate local processes. Anyone with access to the local service may read or modify its state. The optional monitor can contact user-selected local and remote endpoints (including private networks), and uses environment proxy settings. Do not enter sensitive credentials or untrusted URLs; monitor data and URLs can appear in local config and logs. The monitor remains idle until explicitly started or fetched.

Report security issues privately using GitHub Security → Report a vulnerability if enabled. If unavailable, request a private reporting channel from the maintainer without disclosing exploit details publicly. Include affected version, environment, impact and minimal reproduction. No SLA or bounty is promised. Please avoid testing other people's systems without permission.

The first planned public release is v1.0.0. No earlier public versions are maintained by this repository. This document does not claim a comprehensive security audit.
