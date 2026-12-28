import { useSectionReveal } from '@/hooks/use-reveal';
import { Reveal, Fade } from '@/components/text-reveal';
import { MagneticButton } from '@/components/magnetic-button';

export function Nav() {
  return (
    <header className="site-header">
      <a className="masthead" href="#intro">
        Vélora <span>Paris</span>
      </a>
      <nav className="eyebrow" aria-label="Main navigation">
        <a href="#discovery">Maison</a>
        <a href="#essence">Notes</a>
        <a href="#signature">Collection</a>
      </nav>
    </header>
  );
}

interface SprayControls {
  spray: () => void;
  spraying: boolean;
  sprayReady: boolean;
}

function SprayButton({ spray, spraying, sprayReady }: SprayControls) {
  if (!sprayReady) return null;
  return (
    <button
      type="button"
      className="magnetic-btn eyebrow spray-button"
      onClick={spray}
      aria-disabled={spraying}
    >
      <span>Try the spray</span>
      <span aria-hidden="true">✦</span>
    </button>
  );
}

export function SceneIntro(controls: SprayControls) {
  const ref = useSectionReveal<HTMLElement>();
  return (
    <section id="intro" ref={ref} className="scene-section hero">
      <div className="hero-copy">
        <div className="hero-heading">
          <p className="eyebrow scene-kicker">Maison de Parfum · Paris</p>
          <h1 className="scene-title">
            The Invisible <em>Signature</em>
          </h1>
        </div>
        <div className="hero-action">
          <p>Bergamot, amber and sandalwood. A fragrance study in glass and light.</p>
          <div className="hero-actions">
            <MagneticButton href="#discovery">Discover</MagneticButton>
            <SprayButton {...controls} />
          </div>
        </div>
      </div>
      <div className="scroll-cue eyebrow" aria-hidden="true">
        <span />
        Scroll to explore
      </div>
    </section>
  );
}

export function SceneDiscovery() {
  const ref = useSectionReveal<HTMLElement>();
  return (
    <section id="discovery" ref={ref} className="scene-section chapter chapter-left">
      <div className="chapter-copy">
        <Fade>
          <p className="eyebrow scene-kicker">The flacon</p>
        </Fade>
        <h2 className="scene-title">
          <Reveal delay={90}>
            The Shape <em>of Glass</em>
          </Reveal>
        </h2>
        <Fade delay={180}>
          <p className="chapter-description">
            A heavy glass base, rounded edges and a fluted gold cap frame the amber inside.
          </p>
        </Fade>
      </div>
    </section>
  );
}

const NOTES = [
  { type: 'Top', name: 'Bergamot', desc: 'Bright citrus peel' },
  { type: 'Heart', name: 'Amber', desc: 'Warm resin' },
  { type: 'Base', name: 'Sandalwood', desc: 'Soft, dry wood' },
];

export function SceneEssence() {
  const ref = useSectionReveal<HTMLElement>();
  return (
    <section id="essence" ref={ref} className="scene-section chapter chapter-right">
      <div className="chapter-copy">
        <Fade>
          <p className="eyebrow scene-kicker">The composition</p>
        </Fade>
        <h2 className="scene-title">
          <Reveal delay={90}>
            The Anatomy <em>of Scent</em>
          </Reveal>
        </h2>
        <dl className="notes">
          {NOTES.map((note, i) => (
            <Fade key={note.name} delay={150 + i * 65} className="note-row">
              <dt>
                {note.name} <span className="eyebrow">{note.type}</span>
              </dt>
              <dd>{note.desc}</dd>
            </Fade>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function SceneTransformation() {
  const ref = useSectionReveal<HTMLElement>();
  return (
    <section id="transformation" ref={ref} className="scene-section chapter chapter-left">
      <div className="chapter-copy">
        <Fade>
          <p className="eyebrow scene-kicker">The drydown</p>
        </Fade>
        <h2 className="scene-title">
          <Reveal delay={90}>
            What <em>Lingers</em>
          </Reveal>
        </h2>
        <Fade delay={180}>
          <p className="chapter-description">The citrus fades. Amber softens into a dry sandalwood finish.</p>
        </Fade>
      </div>
    </section>
  );
}

export function SceneSignature(controls: SprayControls) {
  const ref = useSectionReveal<HTMLElement>();
  return (
    <section id="signature" ref={ref} className="scene-section signature">
      <div className="chapter-copy">
        <Fade>
          <p className="eyebrow scene-kicker">Vélora Paris</p>
        </Fade>
        <h2 className="scene-title">
          <Reveal delay={90}>
            Essence <em>No. 01</em>
          </Reveal>
        </h2>
        <Fade delay={160}>
          <p className="signature-volume eyebrow">100 ml · Eau de Parfum</p>
        </Fade>
        <Fade delay={230} className="signature-actions">
          <SprayButton {...controls} />
          <MagneticButton href="#intro">Back to top</MagneticButton>
        </Fade>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <a href="#intro" className="masthead">
        Vélora <span>Paris</span>
      </a>
      <p className="eyebrow">
        Design and development by <a href="https://github.com/piotrekkk220">Piotr Okonek</a>
      </p>
    </footer>
  );
}
