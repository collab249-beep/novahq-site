# novahq.uk: the public NEXORA website

Static pages, served by GitHub Pages from `main`, behind Cloudflare. No scripts, no cookies, no
analytics, no outside resources.

- Edit the copy in `content/*.html` (one file per page, front matter at the top) and the settings in
  `tools/site.json`.
- Build: `node tools/build.mjs`. This writes the page folders, `404.html`, `sitemap.xml`, `robots.txt`
  and `.well-known/security.txt`. Commit the built files: Pages serves them as they are.
- Check: from the NEXORA repository, run `node scripts/check-website.ts <path to this folder>`.
- The enquiry form is off until `app.novahq.uk` is live and accepting enquiries. Then set
  `"enquiryForm": true` in `tools/site.json` and rebuild. Until then the contact page offers email.
- `"appLive"` stays `false` until `app.novahq.uk` is deployed and passing its smoke checks. While it is false, no page
  links to the sign-in address. Set it to `true` and rebuild once the app is live.

Deployment, DNS and the go-live checklist are documented in the NEXORA repository, under
`docs/website/`. Nothing here is published until the owner merges into `main`.
