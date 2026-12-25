// Hình nền: vài cảnh vẽ sẵn bằng SVG, hoặc ảnh của bạn. Chỉ lưu trên máy này.
const KEY = 'lich-lam-nen';

const svg = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" preserveAspectRatio="xMidYMax slice">${body}</svg>`)}")`;
const sky = (a, b, c) => `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><path fill="url(#g)" d="M0 0h1200v1200H0z"/>`;
const cloud = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" fill="${c}" d="M20 60a30 30 0 0 1 10-58 44 44 0 0 1 80-4 34 34 0 0 1 56 26 20 20 0 0 1 0 36z"/>`;

function town() {
  // Dãy nhà lúc chập tối, ở giữa là cửa hàng còn sáng đèn.
  const house = (x, w, h, c, lit) => {
    let s = `<path fill="${c}" d="M${x} 1200V${1200 - h}h${w}V1200z"/>`;
    for (let i = 0, y = 1230 - h; y < 1060; y += 62) for (let q = x + 22; q < x + w - 34; q += 52) if (++i % 3 === lit) s += `<rect x="${q}" y="${y}" width="26" height="34" rx="3" fill="#ffd98a"/>`;
    return s;
  };
  let awning = '';
  for (let i = 0; i < 10; i++) awning += `<path fill="${i % 2 ? '#fff6ea' : '#ff5c6c'}" d="M${420 + i * 36} 968h36v44a18 18 0 0 1-36 0z"/>`;
  return sky('#4a4a9c', '#f58fa0', '#ffcf9a') + '<circle cx="930" cy="230" r="70" fill="#fff1d6"/>'
    + cloud(130, 250, 1.6, '#ffc2b8') + cloud(700, 420, 1.2, '#ffd2bd')
    + '<path fill="#8a5a9c" d="M0 900q180-130 380-60t420-50 400 60v350H0z"/>'
    + house(0, 170, 430, '#4b3a78', 1) + house(170, 210, 310, '#5b4488', 2) + house(820, 180, 370, '#54407f', 0) + house(1000, 200, 500, '#43346e', 1)
    + '<path fill="#fff6ea" d="M420 900h360v300H420z"/><path fill="#ff5c6c" d="M420 900h360v68H420z"/><circle cx="600" cy="934" r="20" fill="#fff6ea"/>' + awning
    + '<path fill="#ffe7a8" d="M446 1040h180v110H446zM652 1040h102v160H652z"/><path stroke="#c99a5b" stroke-width="6" d="M446 1094h180M703 1040v160"/>'
    + '<path fill="#33285a" d="M0 1180h1200v20H0z"/>';
}
const sea = () => sky('#38b6e8', '#a5e6f2', '#e8fbf4') + '<circle cx="900" cy="250" r="95" fill="#fff3b0"/>' + cloud(140, 210, 2, '#fff') + cloud(620, 430, 1.3, '#f3fdff')
  + '<path fill="#1aa3c9" d="M0 720h1200v480H0z"/><path fill="#ffffff" d="M700 700l0-150 95 150zM690 700v-110l-62 110z"/><path fill="#e4504f" d="M610 712h200l-34 40H648z"/>'
  + '<path fill="#36bcd6" d="M0 820q100-34 200 0t200 0 200 0 200 0 200 0 200 0v380H0z"/><path fill="#7fdbe2" d="M0 930q120-40 240 0t240 0 240 0 240 0 240 0v270H0z"/><path fill="#ffe6b0" d="M0 1050q300-70 640-10t560-30v190H0z"/>';
const hills = () => sky('#c9efc2', '#eef9d2', '#fdf6d0') + '<circle cx="280" cy="260" r="85" fill="#ffd866"/>' + cloud(660, 230, 1.8, '#fff')
  + '<path fill="#a5d885" d="M0 760q240-180 520-50t680-90v580H0z"/><path fill="#6fbd68" d="M0 900q330-150 640-20t560-70v390H0z"/><path fill="#3f9a5a" d="M0 1040q280-110 600-10t600-50v220H0z"/>'
  + '<g fill="none" stroke="#58ab5f" stroke-width="10"><path d="M0 960q330-150 640-20t560-70M0 1010q330-140 640-20t560-60"/></g>';
const candy = () => {
  let s = '<path fill="#ffd3e2" d="M0 0h1200v1200H0z"/>';
  for (let i = 0; i < 6; i++) s += `<path fill="#ffb5cf" d="M${i * 200} 0h100v1200h-100z" opacity=".55"/><path fill="#ffb5cf" d="M0 ${i * 200}h1200v100H0z" opacity=".55"/>`;
  for (const [x, y] of [[250, 250], [850, 250], [550, 550], [250, 850], [850, 850], [550, 1150]]) s += `<g transform="translate(${x} ${y})"><g fill="#fff">${[0, 72, 144, 216, 288].map(a => `<circle r="24" cy="-28" transform="rotate(${a})"/>`).join('')}</g><circle r="17" fill="#ffc93d"/></g>`;
  return s;
};
const night = () => {
  let s = sky('#0d1333', '#27306b', '#5a4b95');
  for (let i = 0; i < 90; i++) s += `<circle cx="${(i * 397) % 1200}" cy="${(i * 211) % 860}" r="${1.5 + i % 3}" fill="#fff" opacity="${.4 + i % 4 * .2}"/>`;
  return s + '<path fill="#ffe9a8" d="M900 150a120 120 0 1 0 90 200 100 100 0 0 1-90-200z"/><path fill="#1c2150" d="M0 1010l190-190 150 140 210-250 230 250 130-110 290 200v150H0z"/><path fill="#111538" d="M0 1100l260-120 300 110 280-130 360 150v90H0z"/>';
};

export const SCENES = {
  town: { name: 'Phố chiều', css: svg(town()) },
  sea: { name: 'Biển', css: svg(sea()) },
  hills: { name: 'Đồi trà', css: svg(hills()) },
  candy: { name: 'Kẹo ngọt', css: svg(candy()) },
  night: { name: 'Đêm sao', css: svg(night()) },
  plain: { name: 'Trắng', css: 'linear-gradient(#f1eff6,#f1eff6)' },
};

export let current = read();
function read() {
  let v = {};
  try { v = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* dùng mặc định */ }
  return {
    scene: SCENES[v.scene] || (v.scene === 'photo' && v.photo) ? v.scene : 'town',
    photo: /^data:image\/jpeg;base64,[\w+/=]+$/.test(v.photo) ? v.photo : '',
    solid: v.solid >= 75 && v.solid <= 100 ? +v.solid : 94,
  };
}
export function apply() {
  const el = document.getElementById('wall');
  el.style.backgroundImage = current.scene === 'photo' ? `url("${current.photo}")` : SCENES[current.scene].css;
  document.documentElement.style.setProperty('--solid', current.solid + '%');
}
export function set(patch) {
  const next = { ...current, ...patch };
  localStorage.setItem(KEY, JSON.stringify(next)); // hết chỗ thì ném lỗi, giữ nguyên nền cũ
  current = next;
  apply();
}

/** Thu nhỏ ảnh rồi lưu, để vừa bộ nhớ của trình duyệt. */
export async function usePhoto(file) {
  let img;
  try { img = await createImageBitmap(file); } catch { throw new Error('Không đọc được ảnh này. Thử ảnh JPG hoặc PNG.'); }
  for (const size of [1800, 1300, 900]) {
    const k = Math.min(1, size / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    try { return set({ scene: 'photo', photo: c.toDataURL('image/jpeg', .82) }); } catch { /* thử cỡ nhỏ hơn */ }
  }
  throw new Error('Bộ nhớ trình duyệt đã đầy, không lưu được ảnh.');
}
