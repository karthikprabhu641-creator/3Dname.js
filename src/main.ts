import './style.css';
import { Experience } from './core/Experience';

const canvas = document.querySelector<HTMLCanvasElement>('#scene-canvas');
if (!canvas) {
  throw new Error('Could not find #scene-canvas element');
}

const experience = new Experience(canvas);

// Clean up WebGL resources on Vite HMR
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    experience.dispose();
  });
}
