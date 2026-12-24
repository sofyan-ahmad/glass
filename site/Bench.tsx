import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { GlassLens, GlassSlider, supportsBackdropRefraction } from '../src/react';

/** The rows of the chart, largest first, with the acuity an eye chart prints beside each. */
const ROWS = [
  ['G', '20/200'],
  ['L I', '20/100'],
  ['Q U I', '20/70'],
  ['D G L A', '20/50'],
  ['S S B E N', '20/40'],
  ['D S L I G H', '20/30'],
  ['T A T T H E E', '20/25'],
  ['D G E S F I R S T', '20/20'],
] as const;

const STEP_PX = 16;
/** Smaller on a phone, so there is chart left to see, to press and to scroll the page by. */
const lensSize = (stageWidth: number) =>
  stageWidth < 480 ? { width: 170, height: 120 } : { width: 260, height: 170 };

/** An eye chart with a lens to drag over it, and the numbers that shape the lens. */
export function Bench() {
  const stageRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number } | null>(null);
  const [lens, setLens] = useState({ x: 0, y: 0 });
  const [size, setSize] = useState(lensSize(Infinity));
  const [optics, setOptics] = useState({ bezel: 46, depth: 60, ior: 1.5 });
  const [refracts, setRefracts] = useState(true);

  const moveTo = (x: number, y: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const { width, height } = lensSize(stage.clientWidth);
    setLens({
      x: Math.max(0, Math.min(x, stage.clientWidth - width)),
      y: Math.max(0, Math.min(y, stage.clientHeight - height)),
    });
  };

  useEffect(() => {
    setRefracts(supportsBackdropRefraction());
    const stage = stageRef.current;
    if (!stage) return;
    // Over the second and third rows, so its edge has letters to bend.
    moveTo(
      (stage.clientWidth - lensSize(stage.clientWidth).width) * 0.52,
      stage.clientHeight * 0.36,
    );
    // Kept inside when the stage gets narrower.
    const observer = new ResizeObserver(() => {
      setSize(lensSize(stage.clientWidth));
      setLens((last) => (moveTo(last.x, last.y), last));
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { x: e.clientX - lens.x, y: e.clientY - lens.y };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (grab.current) moveTo(e.clientX - grab.current.x, e.clientY - grab.current.y);
  };
  const release = () => {
    grab.current = null;
  };
  /** A press on the chart brings the lens there: the way to move it without dragging. */
  const onStageClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('.bench-lens')) return;
    const stage = e.currentTarget.getBoundingClientRect();
    moveTo(e.clientX - stage.left - size.width / 2, e.clientY - stage.top - size.height / 2);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      e.key
    ];
    if (!by) return;
    e.preventDefault();
    moveTo(lens.x + by[0]! * STEP_PX, lens.y + by[1]! * STEP_PX);
  };

  return (
    <div className="bench">
      <div ref={stageRef} className="bench-stage" onClick={onStageClick}>
        <div className="chart" aria-hidden="true">
          {ROWS.map(([letters, acuity]) => (
            <div key={acuity} className="chart-row">
              <span className="chart-letters">{letters}</span>
              <span className="chart-acuity">{acuity}</span>
            </div>
          ))}
        </div>
        <GlassLens
          {...optics}
          lit
          shape="xl"
          role="group"
          tabIndex={0}
          aria-label="Lens. Drag it, press the chart, or use the arrow keys."
          className="bench-lens"
          style={{ ...size, transform: `translate(${lens.x}px, ${lens.y}px)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={release}
          onPointerCancel={release}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="bench-controls">
        <GlassSlider
          label="Refractive index"
          min={1}
          max={2.4}
          step={0.05}
          value={optics.ior}
          onChange={(e) => setOptics({ ...optics, ior: e.target.valueAsNumber })}
          showValue
          formatValue={(n) => n.toFixed(2)}
        />
        <GlassSlider
          label="Glass depth"
          min={0}
          max={120}
          value={optics.depth}
          onChange={(e) => setOptics({ ...optics, depth: e.target.valueAsNumber })}
          showValue
          formatValue={(n) => `${n} px`}
        />
        <GlassSlider
          label="Bezel width"
          min={4}
          max={80}
          value={optics.bezel}
          onChange={(e) => setOptics({ ...optics, bezel: e.target.valueAsNumber })}
          showValue
          formatValue={(n) => `${n} px`}
        />
        <p className="note">
          {refracts
            ? 'Air is 1.00, water 1.33, window glass 1.50, diamond 2.42.'
            : 'This browser cannot bend a backdrop, so the lens is clear, blurred glass here. Open the page in Chrome or Edge to see it refract.'}
        </p>
      </div>
    </div>
  );
}
