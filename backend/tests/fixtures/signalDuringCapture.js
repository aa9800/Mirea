// screenshotProcess.test.js 가 별도 프로세스로 띄우는 스크립트.
// 자기 SIGINT 리스너가 있는 "백엔드"가 촬영 도중 SIGINT 를 받는 상황을 흉내 낸다.
// 사용: node signalDuringCapture.js <projectDir> <outFile>
const fs = require('fs');
const path = require('path');
const { captureDevServerScreenshot } = require('../../src/lib/screenshot');

const [projectDir, outFile] = process.argv.slice(2);
const pidFile = path.join(projectDir, 'server.pid');
let sigintCount = 0;
process.on('SIGINT', () => {
  sigintCount += 1;
  // 리스너가 처리를 맡았으니 잠시 뒤 스스로 정상 종료한다.
  setTimeout(() => {
    fs.writeFileSync(outFile, JSON.stringify({ sigintCount }));
    process.exit(0);
  }, 1000);
});

captureDevServerScreenshot(projectDir).catch(() => {});
const iv = setInterval(() => {
  if (fs.existsSync(pidFile)) {
    clearInterval(iv);
    process.kill(process.pid, 'SIGINT');
  }
}, 50);
