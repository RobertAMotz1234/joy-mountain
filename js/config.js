/**
 * config.js — site settings that aren't secrets.
 *
 * IMAGE_BASE_URL is the CloudFront distribution in front of the private S3
 * bucket that holds the product photos. Every visitor's browser has to know
 * it to load a photo, so it is public by nature — the same as the Cognito
 * pool and client IDs in auth.js.
 *
 * Product data stores only the photo's path (its S3 object key), e.g.
 * "products/mountain-honey/main-v1.webp". The page adds this base in front.
 * If the address ever changes (a custom domain, say), only this line changes.
 */

export const IMAGE_BASE_URL = 'https://do338ya2jlnwt.cloudfront.net';
