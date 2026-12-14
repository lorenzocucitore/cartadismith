import { renderYouTubeSlot } from './components/videoConfig.js';
import { initLandingPreview } from './components/landingPreview.js';
import { initGenesisSimulator } from './components/genesis.js';
import { initLabSimulator, renderMathIn } from './components/lab.js';
import { initExamplesPage } from './components/examples.js';

function boot() {
  const landingSvg = document.getElementById('landing-preview-svg');
  if (landingSvg) {
    initLandingPreview(landingSvg);
  }

  const youtubeUsageSlot = document.getElementById('youtube-embed-slot');
  if (youtubeUsageSlot) {
    renderYouTubeSlot(youtubeUsageSlot, 'usage');
  }

  const examplesRoot = document.getElementById('examples-root');
  if (examplesRoot) {
    initExamplesPage(examplesRoot);
  }

  const genesisContainer = document.getElementById('genesis-workbench');
  if (genesisContainer) {
    initGenesisSimulator(genesisContainer);
  }

  const labContainer = document.getElementById('lab-workbench');
  if (labContainer) {
    initLabSimulator(labContainer);
  }

  renderMathIn(document.body);

  const slider = document.getElementById('gen-morph-slider');
  if (slider) slider.dispatchEvent(new Event('input'));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
