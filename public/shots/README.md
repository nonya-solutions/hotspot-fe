# Landing page screenshots ("shots")

The marketing site (`src/pages/Landing.tsx`) shows these files in its
screenshot grid. Until a file exists, its card shows a clean placeholder
with the expected file name, so you can add them one at a time.

- Format: PNG or JPG renamed to the `.webp` name below (or change `file` in `SHOTS`).
- Size: **1600 × 1200 (4:3)**. Cropped from the top if the ratio differs.
- Light mode, real-looking but non-sensitive data (no real phone numbers or names).
- Dark mode (optional): the grid shows dark, light, dark in each row of three, by position,
  so any shot can land on a dark slot. Put a real dark-theme capture with the same name in
  `dark/` (e.g. `dark/dashboard.webp`); until then the light capture is recoloured to the dark theme (hues kept).

| File | Screen |
|---|---|
| dashboard.webp | Dashboard overview |
| portal-buy.webp | Captive portal: buying a package with Mobile Money (phone screenshot centred on a light background) |
| sales.webp | Sales list / revenue |
| vouchers.webp | Voucher batches |
| voucher-print.webp | Printable voucher sheet with QR codes |
| router-health.webp | Router health / analytics |
| router-setup.webp | Add router (one-command setup) |
| payouts.webp | Disbursements / payouts |
| wallet.webp | Transactions / wallet |
| portal-login.webp | Captive portal login page (phone screenshot) |
| packages.webp | Packages |
| team.webp | Users & roles |
| collections.webp | Collections: each agent's sales, expenses and amount to collect |
