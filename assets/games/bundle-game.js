#!/usr/bin/env node
/**
 * Game Bundler - Inlines all JS and CSS into a single HTML file
 * Usage: node bundle-game.js <game-folder> [output-file]
 */

const fs = require('fs');
const path = require('path');

function bundleGame(gameDir, outputFile) {
  // Find the entry HTML file
  let htmlFile = path.join(gameDir, 'index.html');
  if (!fs.existsSync(htmlFile)) {
    htmlFile = path.join(gameDir, 'public', 'index.html');
  }
  if (!fs.existsSync(htmlFile)) {
    htmlFile = path.join(gameDir, 'src', 'index.html');
  }

  if (!fs.existsSync(htmlFile)) {
    console.error(`No index.html found in ${gameDir}`);
    process.exit(1);
  }

  console.log(`Bundling ${htmlFile}...`);
  let html = fs.readFileSync(htmlFile, 'utf-8');
  const baseDir = path.dirname(htmlFile);

  // Inline CSS files - handle both href before and after rel
  const cssRegex = /<link[^>]*href=["']([^"']+\.css)["'][^>]*>/gi;

  html = html.replace(cssRegex, (match, href) => {
    return inlineCSS(href, baseDir, match);
  });

  // Inline JS files
  const jsRegex = /<script[^>]*src=["']([^"']+)["'][^>]*><\/script>/gi;

  html = html.replace(jsRegex, (match, src) => {
    return inlineJS(src, baseDir, match);
  });

  // Write output
  const output = outputFile || path.join(gameDir, 'bundled.html');
  fs.writeFileSync(output, html);
  console.log(`Bundled to ${output}`);
  console.log(`Size: ${(fs.statSync(output).size / 1024).toFixed(1)} KB`);
}

function inlineCSS(href, baseDir, original) {
  // Skip external URLs
  if (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//')) {
    console.log(`  Skipping external CSS: ${href}`);
    return original;
  }

  const cssPath = path.resolve(baseDir, href);
  if (!fs.existsSync(cssPath)) {
    console.warn(`  CSS not found: ${cssPath}`);
    return original;
  }

  console.log(`  Inlining CSS: ${href}`);
  let css = fs.readFileSync(cssPath, 'utf-8');

  // Inline @import statements
  css = css.replace(/@import\s+(?:url\()?["']?([^"')]+)["']?\)?;?/gi, (match, importHref) => {
    const importPath = path.resolve(path.dirname(cssPath), importHref);
    if (fs.existsSync(importPath)) {
      console.log(`    Inlining @import: ${importHref}`);
      return fs.readFileSync(importPath, 'utf-8');
    }
    return match;
  });

  // Convert relative URLs in CSS to data URIs for small files
  css = css.replace(/url\(["']?([^"')]+)["']?\)/gi, (match, url) => {
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
      return match;
    }
    const assetPath = path.resolve(path.dirname(cssPath), url);
    if (fs.existsSync(assetPath)) {
      const stat = fs.statSync(assetPath);
      if (stat.size < 50000) { // Only inline files < 50KB
        const ext = path.extname(assetPath).toLowerCase();
        const mimeTypes = {
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.gif': 'image/gif',
          '.svg': 'image/svg+xml',
          '.woff': 'font/woff',
          '.woff2': 'font/woff2',
          '.ttf': 'font/ttf',
          '.eot': 'application/vnd.ms-fontobject'
        };
        const mime = mimeTypes[ext] || 'application/octet-stream';
        const base64 = fs.readFileSync(assetPath).toString('base64');
        console.log(`    Inlining asset: ${url} (${(stat.size/1024).toFixed(1)}KB)`);
        return `url(data:${mime};base64,${base64})`;
      }
    }
    return match;
  });

  return `<style>\n${css}\n</style>`;
}

function inlineJS(src, baseDir, original) {
  // Skip external URLs
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//')) {
    console.log(`  Skipping external JS: ${src}`);
    return original;
  }

  const jsPath = path.resolve(baseDir, src);
  if (!fs.existsSync(jsPath)) {
    console.warn(`  JS not found: ${jsPath}`);
    return original;
  }

  console.log(`  Inlining JS: ${src}`);
  const js = fs.readFileSync(jsPath, 'utf-8');

  return `<script>\n${js}\n</script>`;
}

// Main
const args = process.argv.slice(2);
if (args.length < 1) {
  console.log('Usage: node bundle-game.js <game-folder> [output-file]');
  process.exit(1);
}

bundleGame(args[0], args[1]);
