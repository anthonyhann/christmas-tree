import { useEffect, type ReactNode } from 'react';
import {
  CARD_STYLES,
  DECOR_LIMITS,
  DEFAULT_DECOR,
  LIGHT_THEMES,
  ORNAMENT_THEMES,
  SCENE_THEMES,
  STAR_STYLES,
  type CardStyle,
  type DecorConfig,
  type LightTheme,
  type OrnamentTheme,
  type SceneTheme,
  type StarStyle,
  type TreeBody,
} from '../lib/decor';
import { useScene } from '../lib/store';

const STORAGE_KEY = 'aurora-noel:decor';

const SCENE_THEME_KEYS = Object.keys(SCENE_THEMES) as SceneTheme[];
const LIGHT_THEME_KEYS = Object.keys(LIGHT_THEMES) as LightTheme[];
const ORNAMENT_THEME_KEYS = Object.keys(ORNAMENT_THEMES) as OrnamentTheme[];
const CARD_STYLE_KEYS = Object.keys(CARD_STYLES) as CardStyle[];

const TREE_BODY_OPTIONS: { id: TreeBody; label: string }[] = [
  { id: 'particle', label: '粒子树' },
  { id: 'solid', label: '实体树' },
];

type RangeKey = 'lightCount' | 'ornamentCount' | 'giftCount' | 'cardScale' | 'snow' | 'aurora';

type Option<K extends string> = { id: K; label: string };

type SectionProps = {
  title: string;
  enabled?: boolean;
  onToggle?: () => void;
  children?: ReactNode;
};

type SegmentedProps<K extends string> = {
  label: string;
  options: Option<K>[];
  value: K;
  disabled?: boolean;
  onChange: (value: K) => void;
};

type SliderProps = {
  label: string;
  range: RangeKey;
  value: number;
  display: string;
  disabled?: boolean;
  onChange: (value: number) => void;
};

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={checked ? 'decor-switch on' : 'decor-switch'}
      onClick={onChange}
    >
      <span className="decor-switch-knob" aria-hidden="true" />
    </button>
  );
}

function Section({ title, enabled, onToggle, children }: SectionProps) {
  return (
    <section className="decor-section">
      <div className="decor-section-head">
        <h3>{title}</h3>
        {onToggle !== undefined && enabled !== undefined && (
          <Toggle label={title} checked={enabled} onChange={onToggle} />
        )}
      </div>
      <div className={enabled === false ? 'decor-section-body is-off' : 'decor-section-body'}>{children}</div>
    </section>
  );
}

function Segmented<K extends string>({ label, options, value, disabled, onChange }: SegmentedProps<K>) {
  return (
    <div className="decor-seg" role="radiogroup" aria-label={label} aria-disabled={disabled ? 'true' : undefined}>
      {options.map(option => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === value}
          className={option.id === value ? 'decor-seg-item is-active' : 'decor-seg-item'}
          disabled={disabled}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, range, value, display, disabled, onChange }: SliderProps) {
  const limits = DECOR_LIMITS[range];
  return (
    <label className="decor-slider">
      <span className="decor-slider-head">
        <span className="decor-slider-label">{label}</span>
        <output className="decor-slider-value">{display}</output>
      </span>
      <input
        type="range"
        min={limits.min}
        max={limits.max}
        step={limits.step}
        value={value}
        disabled={disabled}
        onChange={event => onChange(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

/**
 * 右侧布置抽屉：主题、灯光、彩球、礼盒、贺卡、相框、树顶星、雪量、极光与摆放。
 * 所有改动都通过 store 的 patchDecor / setDecor 写入，并在变化时落一份到 localStorage。
 */
export function DecorPanel() {
  const open = useScene(state => state.decorOpen);
  const decor = useScene(state => state.decor);
  const setDecor = useScene(state => state.setDecor);
  const setDecorOpen = useScene(state => state.setDecorOpen);
  const patchDecor = useScene(state => state.patchDecor);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decor));
    } catch {
      /* 隐私模式或配额已满：静默放弃持久化 */
    }
  }, [decor]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDecorOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setDecorOpen]);

  if (!open) return null;

  const sceneOptions: Option<SceneTheme>[] = SCENE_THEME_KEYS.map(key => ({ id: key, label: SCENE_THEMES[key].label }));
  const lightOptions: Option<LightTheme>[] = LIGHT_THEME_KEYS.map(key => ({ id: key, label: LIGHT_THEMES[key].label }));
  const ornamentOptions: Option<OrnamentTheme>[] = ORNAMENT_THEME_KEYS.map(key => ({
    id: key,
    label: ORNAMENT_THEMES[key].label,
  }));
  const cardOptions: Option<CardStyle>[] = CARD_STYLE_KEYS.map(key => ({ id: key, label: CARD_STYLES[key].label }));
  const starOptions: Option<StarStyle>[] = STAR_STYLES.map(star => ({ id: star.id, label: star.label }));

  const setNumber = (key: RangeKey) => (value: number) => {
    if (!Number.isFinite(value)) return;
    patchDecor({ [key]: value } as Partial<DecorConfig>);
  };

  return (
    <aside className="decor" aria-label="布置圣诞树">
      <header className="decor-head">
        <h2>布置</h2>
        <button type="button" className="decor-close" aria-label="关闭布置面板" onClick={() => setDecorOpen(false)}>
          ×
        </button>
      </header>

      <div className="decor-body">
        <Section title="场景主题">
          <Segmented
            label="场景主题"
            options={sceneOptions}
            value={decor.theme}
            onChange={theme => patchDecor({ theme })}
          />
        </Section>

        <Section
          title="灯光"
          enabled={decor.lightsOn}
          onToggle={() => patchDecor({ lightsOn: !decor.lightsOn })}
        >
          <Segmented
            label="灯串配色"
            options={lightOptions}
            value={decor.lightTheme}
            disabled={!decor.lightsOn}
            onChange={lightTheme => patchDecor({ lightTheme })}
          />
          <Slider
            label="数量"
            range="lightCount"
            value={decor.lightCount}
            display={String(decor.lightCount)}
            disabled={!decor.lightsOn}
            onChange={setNumber('lightCount')}
          />
        </Section>

        <Section
          title="彩球"
          enabled={decor.ornamentsOn}
          onToggle={() => patchDecor({ ornamentsOn: !decor.ornamentsOn })}
        >
          <Segmented
            label="彩球配色"
            options={ornamentOptions}
            value={decor.ornamentTheme}
            disabled={!decor.ornamentsOn}
            onChange={ornamentTheme => patchDecor({ ornamentTheme })}
          />
          <Slider
            label="数量"
            range="ornamentCount"
            value={decor.ornamentCount}
            display={String(decor.ornamentCount)}
            disabled={!decor.ornamentsOn}
            onChange={setNumber('ornamentCount')}
          />
        </Section>

        <Section title="礼盒" enabled={decor.giftsOn} onToggle={() => patchDecor({ giftsOn: !decor.giftsOn })}>
          <Slider
            label="数量"
            range="giftCount"
            value={decor.giftCount}
            display={String(decor.giftCount)}
            disabled={!decor.giftsOn}
            onChange={setNumber('giftCount')}
          />
        </Section>

        <Section title="贺卡" enabled={decor.cardsOn} onToggle={() => patchDecor({ cardsOn: !decor.cardsOn })}>
          <Segmented
            label="相框样式"
            options={cardOptions}
            value={decor.cardStyle}
            disabled={!decor.cardsOn}
            onChange={cardStyle => patchDecor({ cardStyle })}
          />
          <Slider
            label="尺寸"
            range="cardScale"
            value={decor.cardScale}
            display={formatPercent(decor.cardScale)}
            disabled={!decor.cardsOn}
            onChange={setNumber('cardScale')}
          />
        </Section>

        <Section title="照片相框" enabled={decor.framesOn} onToggle={() => patchDecor({ framesOn: !decor.framesOn })}>
          <p className="decor-hint">关掉后树上不再显示你的照片。</p>
        </Section>

        <Section title="树体">
          <Segmented
            label="树体渲染方式"
            options={TREE_BODY_OPTIONS}
            value={decor.treeBody}
            onChange={treeBody => patchDecor({ treeBody })}
          />
          <p className="decor-hint">
            {decor.treeBody === 'solid'
              ? '实体树：内部加一层枝桠树芯，静止时更厚实；散开时树芯淡出。'
              : '粒子树：全部用粒子针叶，散开时逐颗飞出去，流动感更强。'}
          </p>
        </Section>

        <Section title="树顶星">
          <Segmented
            label="树顶星样式"
            options={starOptions}
            value={decor.starStyle}
            onChange={starStyle => patchDecor({ starStyle })}
          />
        </Section>

        <Section title="雪量">
          <Slider
            label="强度"
            range="snow"
            value={decor.snow}
            display={formatPercent(decor.snow)}
            onChange={setNumber('snow')}
          />
        </Section>

        <Section title="极光强度">
          <Slider
            label="强度"
            range="aurora"
            value={decor.aurora}
            display={formatPercent(decor.aurora)}
            onChange={setNumber('aurora')}
          />
        </Section>

        <Section title="摆放">
          {decor.placements.length > 0 ? (
            <div className="decor-placements">
              <span className="decor-placements-count">已手动摆放 {decor.placements.length} 处</span>
              <button type="button" className="decor-ghost" onClick={() => patchDecor({ placements: [] })}>
                重置摆放
              </button>
            </div>
          ) : (
            <p className="decor-hint">面板打开时，可以直接拖动树上的彩球、礼盒和相框来调整位置。</p>
          )}
        </Section>
      </div>

      <footer className="decor-foot">
        <button type="button" className="decor-ghost" onClick={() => setDecor(DEFAULT_DECOR)}>
          恢复默认
        </button>
        <button type="button" className="decor-primary" onClick={() => setDecorOpen(false)}>
          完成
        </button>
      </footer>
    </aside>
  );
}
