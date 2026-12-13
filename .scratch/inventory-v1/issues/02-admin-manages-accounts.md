# 02: Admin manages accounts

**What to build:** An Admin can create, list and edit Reseller and Admin accounts, and Disable or re-enable a Reseller. Resellers can log in. A Disabled Reseller is refused at login, and any session they already have stops working.

**Blocked by:** 01

**Status:** done

- [x] An Admin can create a Reseller account and an Admin account.
- [x] An Admin can list all accounts with their role and whether they are Disabled.
- [x] An Admin can edit an account's name and login details.
- [x] Disabling a Reseller refuses new logins and rejects existing sessions; re-enabling restores access, with all data intact.
- [x] A Reseller calling any account operation is refused.
- [x] Role checks go through one place, ready for configurable roles later.
