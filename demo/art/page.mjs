import {initStudio} from './studio.mjs';

initStudio();
const replay = document.getElementById('replay');
const nameplate = document.getElementById('nameplate');
replay.onclick = () => {
  const logo = nameplate.querySelector('svg');
  logo.replaceWith(logo.cloneNode(true));
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function showMotionControl() {
  replay.hidden = reduced.matches;
}
showMotionControl();
reduced.addEventListener('change', showMotionControl);
