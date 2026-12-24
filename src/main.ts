import './style.css';
import { Experience } from './core/Experience';
import { StarterModel, type SceneModel } from './scene/Model';
import {
  TREE_GRAPHICS_PRESETS,
  TreeModel,
  type TreeGraphicsQuality,
} from './scene/TreeModel';

interface ModelOption {
  id: string;
  name: string;
  category: string;
  description: string;
  preview: 'solar-system' | 'tree';
  cameraPosition: readonly [number, number, number];
  cameraTarget: readonly [number, number, number];
  create: () => SceneModel;
}

const GRAPHICS_QUALITIES: readonly TreeGraphicsQuality[] = ['low', 'mid', 'high', 'ultra'];

function isTreeGraphicsQuality(value: string | undefined): value is TreeGraphicsQuality {
  return value !== undefined && GRAPHICS_QUALITIES.some((quality) => quality === value);
}

let selectedTreeGraphicsQuality: TreeGraphicsQuality = 'high';
let activeTreeModel: TreeModel | null = null;

const MODEL_CATALOG: readonly ModelOption[] = [
  {
    id: 'solar-system',
    name: 'Solar System',
    category: 'Planetary system',
    description: 'Explore the Sun and eight orbiting planets.',
    preview: 'solar-system',
    cameraPosition: [8, 12, 17],
    cameraTarget: [0, 0, 0],
    create: () => new StarterModel(),
  },
  {
    id: 'wind-tree',
    name: 'Wind Tree',
    category: 'Nature simulation',
    description: 'Watch a living tree sway in a shifting breeze.',
    preview: 'tree',
    cameraPosition: [7, 4.2, 9],
    cameraTarget: [0, 2.7, 0],
    create: () => new TreeModel(selectedTreeGraphicsQuality),
  },
];

const canvas = document.querySelector<HTMLCanvasElement>('#scene-canvas');
const modelMenu = document.querySelector<HTMLElement>('#model-menu');
const modelList = document.querySelector<HTMLDivElement>('#model-list');
const modelCount = document.querySelector<HTMLElement>('#model-count');
const openMenuButton = document.querySelector<HTMLButtonElement>('#btn-open-model-menu');
const graphicsToggleButton = document.querySelector<HTMLButtonElement>('#btn-toggle-tree-graphics');
const graphicsPanel = document.querySelector<HTMLElement>('#tree-graphics-quality');
if (
  !canvas ||
  !modelMenu ||
  !modelList ||
  !modelCount ||
  !openMenuButton ||
  !graphicsToggleButton ||
  !graphicsPanel
) {
  throw new Error('Could not find the model gallery elements');
}
const sceneCanvas = canvas;
const galleryMenu = modelMenu;
const galleryList = modelList;
const galleryCount = modelCount;
const galleryButton = openMenuButton;
const treeGraphicsToggle = graphicsToggleButton;
const treeGraphicsPanel = graphicsPanel;
const qualityButtons = Array.from(
  treeGraphicsPanel.querySelectorAll<HTMLButtonElement>('[data-graphics-quality]'),
);
if (qualityButtons.length !== GRAPHICS_QUALITIES.length) {
  throw new Error('Could not find all tree graphics quality buttons');
}

const initialModel = MODEL_CATALOG[0];
if (!initialModel) {
  throw new Error('The model catalog must contain an initial model');
}

const experience = new Experience(sceneCanvas, initialModel.create());
let activeModelId = initialModel.id;
const uiEvents = new AbortController();

function setGraphicsPanelVisible(visible: boolean): void {
  const isVisible = visible && galleryMenu.hidden && activeModelId === 'wind-tree';
  treeGraphicsPanel.hidden = !isVisible;
  treeGraphicsToggle.setAttribute('aria-expanded', String(isVisible));
  treeGraphicsToggle.setAttribute(
    'aria-label',
    isVisible ? 'Close tree graphics settings' : 'Open tree graphics settings',
  );
}

function setMenuVisible(visible: boolean): void {
  galleryMenu.hidden = !visible;
  galleryMenu.setAttribute('aria-hidden', String(!visible));
  galleryButton.hidden = visible;
  galleryButton.setAttribute('aria-expanded', String(visible));
  treeGraphicsToggle.hidden = visible || activeModelId !== 'wind-tree';
  setGraphicsPanelVisible(false);

  if (visible) {
    galleryList.querySelector<HTMLButtonElement>('.model-card')?.focus();
  } else {
    sceneCanvas.focus();
  }
}

for (const option of MODEL_CATALOG) {
  const card = document.createElement('button');
  card.className = 'model-card';
  card.type = 'button';
  card.setAttribute('aria-label', `Open ${option.name}`);

  const preview = document.createElement('span');
  preview.className = 'model-card__preview';
  preview.dataset.preview = option.preview;
  preview.setAttribute('aria-hidden', 'true');
  if (option.preview === 'tree') {
    const tree = document.createElement('span');
    tree.className = 'model-card__tree';
    for (const className of [
      'model-card__canopy model-card__canopy--left',
      'model-card__canopy model-card__canopy--center',
      'model-card__canopy model-card__canopy--right',
      'model-card__tree-trunk',
    ]) {
      const part = document.createElement('span');
      part.className = className;
      tree.append(part);
    }
    preview.append(tree);
  } else {
    for (const className of [
      'model-card__orbit model-card__orbit--one',
      'model-card__orbit model-card__orbit--two',
      'model-card__sun',
    ]) {
      const previewPart = document.createElement('span');
      previewPart.className = className;
      preview.append(previewPart);
    }
  }

  const details = document.createElement('span');
  details.className = 'model-card__details';
  const category = document.createElement('span');
  category.className = 'model-card__category';
  category.textContent = option.category;
  const name = document.createElement('span');
  name.className = 'model-card__name';
  name.textContent = option.name;
  const description = document.createElement('span');
  description.className = 'model-card__description';
  description.textContent = option.description;
  const action = document.createElement('span');
  action.className = 'model-card__action';
  action.textContent = 'Open model';
  details.append(category, name, description, action);
  card.append(preview, details);

  card.addEventListener(
    'click',
    () => {
      if (activeModelId !== option.id) {
        const nextModel = option.create();
        experience.setModel(nextModel);
        activeModelId = option.id;
        activeTreeModel = nextModel instanceof TreeModel ? nextModel : null;
      }
      if (activeTreeModel) {
        const preset = TREE_GRAPHICS_PRESETS[selectedTreeGraphicsQuality];
        activeTreeModel.setGraphicsQuality(selectedTreeGraphicsQuality);
        experience.setTreeGraphicsPerformance(preset.renderScale, preset.shadowMapSize);
      } else {
        experience.resetGraphicsPerformance();
      }
      experience.setCameraView(option.cameraPosition, option.cameraTarget);
      setMenuVisible(false);
    },
    { signal: uiEvents.signal },
  );
  modelList.append(card);
}

for (const button of qualityButtons) {
  const quality = button.dataset.graphicsQuality;
  if (!isTreeGraphicsQuality(quality)) {
    throw new Error('A tree graphics quality button has an invalid value');
  }

  button.setAttribute('aria-pressed', String(quality === selectedTreeGraphicsQuality));
  button.addEventListener(
    'click',
    () => {
      selectedTreeGraphicsQuality = quality;
      for (const qualityButton of qualityButtons) {
        qualityButton.setAttribute(
          'aria-pressed',
          String(qualityButton.dataset.graphicsQuality === selectedTreeGraphicsQuality),
        );
      }
      activeTreeModel?.setGraphicsQuality(quality);
      const preset = TREE_GRAPHICS_PRESETS[quality];
      experience.setTreeGraphicsPerformance(preset.renderScale, preset.shadowMapSize);
    },
    { signal: uiEvents.signal },
  );
}

galleryCount.textContent = `${String(MODEL_CATALOG.length).padStart(2, '0')} ${
  MODEL_CATALOG.length === 1 ? 'MODEL' : 'MODELS'
}`;

galleryButton.addEventListener('click', () => setMenuVisible(true), {
  signal: uiEvents.signal,
});

treeGraphicsToggle.addEventListener(
  'click',
  () => {
    const opening = treeGraphicsPanel.hidden;
    setGraphicsPanelVisible(opening);
    if (opening) {
      qualityButtons.find(
        (button) => button.dataset.graphicsQuality === selectedTreeGraphicsQuality,
      )?.focus();
    }
  },
  { signal: uiEvents.signal },
);

window.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Escape') {
      if (!treeGraphicsPanel.hidden) {
        setGraphicsPanelVisible(false);
        treeGraphicsToggle.focus();
        return;
      }
      const openingMenu = galleryMenu.hidden;
      setMenuVisible(openingMenu);
    }
  },
  { signal: uiEvents.signal },
);

// Clean up WebGL resources and UI listeners on Vite HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    uiEvents.abort();
    experience.dispose();
  });
}
