// Regenerates public/og-default.png (the link-preview image used when a post
// has no cover). Run once after changing name/colours: node scripts/make-og-image.mjs
import sharp from 'sharp';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <filter id="blur"><feGaussianBlur stdDeviation="70"/></filter>
  </defs>
  <rect width="1200" height="630" fill="#faf8f5"/>
  <g filter="url(#blur)" opacity="0.75">
    <circle cx="140" cy="60" r="260" fill="#ffd7b0"/>
    <circle cx="1120" cy="600" r="240" fill="#bcd8ff"/>
    <circle cx="820" cy="250" r="170" fill="#cdf0d8"/>
  </g>
  <text x="96" y="300" font-family="Georgia, serif" font-size="88" font-weight="700" fill="#171614">Daniel Schwartz</text>
  <text x="100" y="380" font-family="Helvetica, Arial, sans-serif" font-size="38" fill="#171614">Site Reliability Engineering · Networks · Automation</text>
  <text x="100" y="540" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#7a7772">blog.schwartzdaniel.com</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile('public/og-default.png');
console.log('public/og-default.png written');
