// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#10202e;--surface:#1a3444;--surface-alt:#15293a;--text:#f4f7f5;--accent:#64e2a8;--on-accent:#0b241c;--quiet:#9db8c4;--line:#2c4b5e;--radius:10px;--radius-lg:16px;}html{background:var(--background);color:var(--text);font-family:'Public Sans',system-ui,sans-serif;}h1,h2,h3{font-family:'Gabarito','Public Sans',sans-serif;font-weight:600;letter-spacing:-0.01em;}a{color:var(--accent);}.ss-primary{background:var(--accent);color:var(--on-accent);border-radius:var(--radius);}.ss-primary:hover{background:#7ceab6;}.ss-primary:active{background:#57cf99;}.ss-primary[aria-disabled='true']{background:var(--surface);color:var(--quiet);}.checkerboard{background-image:conic-gradient(#233c4e 25%,#1a3444 0 50%,#233c4e 0 75%,#1a3444 0);background-size:20px 20px;}";
