import { chromium } from '@playwright/test';
import chromiumBinary from '@sparticuz/chromium';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

export async function launchBrowser() {
  mkdirSync('.playwright', { recursive: true });
  // The packaged Linux browser enables reproducible WebGL tests without a CDN
  // download. Extract its bundled NSS libraries on minimal Linux installations.
  if (process.platform === 'linux' && !process.env.BROWSER_PATH) {
    const dir=resolve('.cache/browser-libs');mkdirSync(dir,{recursive:true});
    if(!existsSync(`${dir}/lib/libnss3.so`)) {
      writeFileSync(`${dir}/libs.tar`,brotliDecompressSync(readFileSync('node_modules/@sparticuz/chromium/bin/al2023.tar.br')));
      execFileSync('tar',['-xf',`${dir}/libs.tar`,'-C',dir]);
    }
    return chromium.launch({
      executablePath:await chromiumBinary.executablePath(),
      args:[...chromiumBinary.args,'--no-sandbox','--enable-unsafe-swiftshader'],
      env:{...process.env,LD_LIBRARY_PATH:`${dir}/lib:${process.env.LD_LIBRARY_PATH||''}`},
      headless:true,
    });
  }
  return chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,headless:true});
}
