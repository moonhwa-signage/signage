// TV 화면 스크립트를 옛 스마트TV 브라우저(삼성 2018년·LG 2018년형, 크로미움 53)도 읽을 수 있는 문법으로 바꿉니다.
// 사용: npm install → npm run build:tv   (src-tv/*.js → public/*.js)
import { build } from 'esbuild';
for (const name of ['shared', 'tv']) {
  await build({
    entryPoints: [`src-tv/${name}.js`],
    outfile: `public/${name}.js`,
    target: ['chrome53'],
    bundle: false,
    minify: false,
    legalComments: 'none',
    banner: { js: `// 자동으로 만든 파일입니다. 고칠 때는 src-tv/${name}.js를 고친 뒤 npm run build:tv` },
  });
}
console.log('public/shared.js, public/tv.js 를 만들었어요.');
