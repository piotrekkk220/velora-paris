import { Component, type ReactNode, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useSpraySound } from '@/hooks/use-spray-sound';
import { HeroTitle } from '@/components/hero-title';
import {
  Nav,
  SceneIntro,
  SceneDiscovery,
  SceneEssence,
  SceneTransformation,
  SceneSignature,
  Footer,
} from '@/sections/scenes';

const ExperienceCanvas = lazy(() => import('@/three/experience-canvas'));

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function detectWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [sprayReady, setSprayReady] = useState(false);
  const [spraying, setSpraying] = useState(false);
  const [request, setRequest] = useState(0);
  const playSound = useSpraySound();
  const onFinished = useCallback(() => setSpraying(false), []);

  useEffect(() => {
    setWebgl(detectWebGL());
  }, []);

  const disableWebGL = useCallback(() => setWebgl(false), []);
  useEffect(() => {
    if (!webgl || sprayReady) return;
    const timeout = window.setTimeout(disableWebGL, 15000);
    return () => window.clearTimeout(timeout);
  }, [webgl, sprayReady, disableWebGL]);
  const loading = webgl !== false && !sprayReady;

  const spray = () => {
    if (spraying || !sprayReady) return;
    playSound();
    setSpraying(true);
    setRequest((id) => id + 1);
  };

  return (
    <div
      className={webgl === false ? 'experience is-static' : loading ? 'experience is-loading' : 'experience'}
    >
      {loading && (
        <div className="scene-loader" role="status">
          <span className="scene-loader-brand">
            VÉLORA <small>PARIS</small>
          </span>
          <span className="scene-loader-progress" aria-hidden="true" />
          <span className="sr-only">Loading the fragrance experience</span>
        </div>
      )}
      <div className="studio" aria-hidden="true">
        <div className="studio-warmth" />
      </div>
      <HeroTitle />
      {webgl && (
        <SceneBoundary onFailure={disableWebGL}>
          <Suspense fallback={null}>
            <ExperienceCanvas request={request} onReady={setSprayReady} onFinished={onFinished} />
          </Suspense>
        </SceneBoundary>
      )}
      <Nav />
      <div className="story">
        <main>
          <SceneIntro spray={spray} spraying={spraying} sprayReady={sprayReady} />
          <SceneDiscovery />
          <SceneEssence />
          <SceneTransformation />
          <SceneSignature spray={spray} spraying={spraying} sprayReady={sprayReady} />
        </main>
        <Footer />
        <span className="sr-only" role="status">
          {spraying ? 'Atomizer spraying' : ''}
        </span>
      </div>
    </div>
  );
}
