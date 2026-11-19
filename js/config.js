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

/*
 * API_BASE_URL is the product API (API Gateway, stack "joy-mountain-api",
 * output "ApiUrl"). Also not a secret: every route refuses requests that
 * don't carry a valid Cognito sign-in token, and only members of the "admin"
 * group can change products. Its CORS settings accept calls only from the
 * live site and http://localhost:3000.
 */
export const API_BASE_URL = 'https://iriyofo2td.execute-api.us-east-2.amazonaws.com';
