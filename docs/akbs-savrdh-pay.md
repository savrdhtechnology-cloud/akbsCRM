# AKBS registration → Savrdh Pay (staged, OFF by default)

This change connects the authenticated customer portal to the actual hosted `https://pay.savrdhtechnologies.com/api/v1/orders` API, using server-only merchant credentials. The customer can continue from the success or tracking view. The existing company bank account and proof upload are unchanged.

Before enabling:
- **Blocking provider issue:** current Savrdh Pay `payee()` and `company()` read global `app_settings`, not the order's tenant. Separate tenant-specific receiving account, company identity, checkout QR, status and receipt/invoice routing must be implemented and verified first. Do not modify the shared receiving account to AKBS; other products use it. Only set `AKBS_SAVRDH_PAY_MERCHANT_ROUTING_VERIFIED=true` after that provider work has been independently verified.
- Create or verify the **dedicated AKBS merchant**, settlement bank account, and AKBS one-time registration product/plan in Savrdh Pay. Confirm the merchant's return-host allowlist includes `crm.akbspoultry.com`. Never reuse another merchant's API key.
- Verify the plan's base price and Savrdh Pay GST rate against the CRM's current payable fee. Discounts require a matching provider plan; a mismatch blocks checkout, not silently charges an alternative amount.
- Configure the five server-only AKBS_SAVRDH_PAY_* variables in the AKBS deployment, with ENABLED=false until ready.
- Test with a controlled non-paying order, retry and return, exact amount, merchant settlement instructions, real bank-backed reconciliation (never the simulator), and refund handling. Verify hosted checkout return and receipt.
- Implement and test signed webhook / verified-order reconciliation to CRM before releasing automated paid status. This PR **does not mark the CRM fee as verified** from redirect, proof, or a Savrdh Pay state. AKBS staff verification remains the source of truth, and do not enable before the operational reconciliation procedure is in place. On return, customer is taken to their own tracked application.
- Keep real payment disabled until the merchant and verification workflow are confirmed. No public key, secret, bank details or live payment is created by this PR.
