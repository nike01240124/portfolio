const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  console.log("Launching browser...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
  });
  const page = await context.newPage();
  
  console.log("Navigating to Threads profile...");
  await page.goto('https://www.threads.net/@voxy_kaitai', { waitUntil: 'domcontentloaded' });
  
  console.log("Waiting for posts to render...");
  await page.waitForTimeout(6000); // 6 seconds wait for React hydration
  
  // Extract all text content
  const content = await page.evaluate(() => {
    // Collect all posts roughly by sweeping for div with specific content, or body text
    return document.body.innerText;
  });
  
  fs.writeFileSync('threads_output.txt', content);
  console.log("Extraction complete. Output saved to threads_output.txt");

  await browser.close();
})();
