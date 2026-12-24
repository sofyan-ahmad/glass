import { useEffect, useState, type ReactNode } from 'react';
import {
  GlassAccordion,
  GlassAccordionItem,
  GlassButton,
  GlassCheckbox,
  GlassInput,
  GlassMenu,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassPopover,
  GlassProgress,
  GlassRadio,
  GlassRadioGroup,
  GlassSegmented,
  GlassSelect,
  GlassSheet,
  GlassSkeleton,
  GlassSlider,
  GlassSpinner,
  GlassSwitch,
  GlassTab,
  GlassTabBar,
  GlassTabBarItem,
  GlassTabList,
  GlassTabPanel,
  GlassTabs,
  GlassTooltip,
  toast,
  useGlassConfirm,
  useGlassMenu,
  useGlassPopover,
} from '../src/react';
import { CodeBlock } from './CodeBlock';
import { Bell, Copy, Home, Search, Trash, User } from './icons';

interface DemoProps {
  id: string;
  title: string;
  about: string;
  code: string;
  children: ReactNode;
}

function Demo({ id, title, about, code, children }: DemoProps) {
  return (
    <article id={id} className="demo" aria-labelledby={`${id}-title`}>
      <header>
        <h3 id={`${id}-title`}>{title}</h3>
        <p>{about}</p>
      </header>
      <div className="demo-stage">{children}</div>
      <details className="demo-code">
        <summary>Code</summary>
        <CodeBlock code={code} label={`Copy the ${title.toLowerCase()} code`} />
      </details>
    </article>
  );
}

function Buttons() {
  return (
    <Demo
      id="buttons"
      title="Buttons"
      about="Nineteen variants, three sizes and a compact density for tables. Touch screens always get a 44px target."
      code={`<GlassButton variant="primary">Buy tickets</GlassButton>
<GlassButton>Preview</GlassButton>
<GlassButton variant="danger-outline" density="compact">Refund</GlassButton>`}
    >
      <div className="row">
        <GlassButton variant="primary">Buy tickets</GlassButton>
        <GlassButton>Preview</GlassButton>
        <GlassButton variant="soft">Add a show</GlassButton>
        <GlassButton variant="outline">Edit</GlassButton>
      </div>
      <div className="row">
        <GlassButton variant="success">Approve</GlassButton>
        <GlassButton variant="danger">Cancel event</GlassButton>
        <GlassButton variant="ghost">Skip</GlassButton>
        <GlassButton variant="dashed">Add a seat</GlassButton>
        <GlassButton variant="link">Resend code</GlassButton>
      </div>
      <div className="row">
        <GlassButton variant="outline" density="compact" size="sm">
          Export
        </GlassButton>
        <GlassButton variant="danger-outline" density="compact" size="sm">
          Refund
        </GlassButton>
        <GlassButton variant="primary" disabled>
          Sold out
        </GlassButton>
      </div>
    </Demo>
  );
}

function Choices() {
  const [days, setDays] = useState({ friday: true, saturday: false });
  const [seat, setSeat] = useState<string | null>('stalls');
  const both = days.friday && days.saturday;
  return (
    <Demo
      id="choices"
      title="Switch, checkbox, radio"
      about="Native inputs that draw themselves. They submit with a form, and the whole row takes the press."
      code={`<GlassSwitch label="Door sales" hint="Sell at the entrance" defaultChecked />
<GlassCheckbox label="Friday" checked={friday} onChange={toggle} />
<GlassRadioGroup label="Seating" value={seat} onChange={setSeat}>
  <GlassRadio value="stalls" label="Stalls" />
  <GlassRadio value="balcony" label="Balcony" />
</GlassRadioGroup>`}
    >
      <GlassSwitch
        label="Door sales"
        hint="Sell the last seats at the entrance"
        position="end"
        defaultChecked
      />
      <GlassSwitch label="Waiting list" position="end" />
      <hr />
      <GlassCheckbox
        label="Every night"
        checked={both}
        indeterminate={!both && (days.friday || days.saturday)}
        onChange={(e) => setDays({ friday: e.target.checked, saturday: e.target.checked })}
      />
      <div className="indent">
        <GlassCheckbox
          label="Friday"
          checked={days.friday}
          onChange={(e) => setDays({ ...days, friday: e.target.checked })}
        />
        <GlassCheckbox
          label="Saturday"
          checked={days.saturday}
          onChange={(e) => setDays({ ...days, saturday: e.target.checked })}
        />
      </div>
      <hr />
      <GlassRadioGroup label="Seating" value={seat} onChange={setSeat} orientation="horizontal">
        <GlassRadio value="stalls" label="Stalls" />
        <GlassRadio value="balcony" label="Balcony" />
        <GlassRadio value="box" label="Box" disabled hint="Sold out" />
      </GlassRadioGroup>
    </Demo>
  );
}

function Ranges() {
  const [view, setView] = useState('week');
  return (
    <Demo
      id="ranges"
      title="Segmented control and slider"
      about="One choice of a few, and a value in a range. The arrow keys work on both, also right to left."
      code={`<GlassSegmented
  label="Range"
  options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]}
  value={view}
  onChange={setView}
/>
<GlassSlider label="House lights" defaultValue={40} showValue formatValue={(n) => \`\${n}%\`} />`}
    >
      <GlassSegmented
        label="Range"
        fill
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'season', label: 'Season' },
        ]}
        value={view}
        onChange={setView}
      />
      <GlassSlider
        label="House lights"
        hint="0% once the show starts"
        defaultValue={40}
        showValue
        formatValue={(n) => `${n}%`}
      />
    </Demo>
  );
}

function Fields() {
  const [email, setEmail] = useState('nadia@example');
  const valid = /^\S+@\S+\.\S+$/.test(email);
  return (
    <Demo
      id="fields"
      title="Fields"
      about="A label, a hint and an error, tied to the control for screen readers."
      code={`<GlassInput
  label="Email"
  type="email"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
  error={valid ? undefined : 'Add the part after the dot, as in example.com'}
/>`}
    >
      <GlassInput
        id="demo-email"
        label="Email"
        type="email"
        autoComplete="off"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        hint="The tickets go here"
        error={valid ? undefined : 'Add the part after the dot, as in example.com'}
      />
      <GlassSelect id="demo-price" label="Price band" defaultValue="b">
        <option value="a">A, front stalls</option>
        <option value="b">B, rear stalls</option>
        <option value="c">C, balcony</option>
      </GlassSelect>
    </Demo>
  );
}

function Overlays() {
  const menu = useGlassMenu();
  const popover = useGlassPopover();
  const [sheet, setSheet] = useState(false);
  const { confirm, dialog } = useGlassConfirm();
  const cancel = async () => {
    const yes = await confirm({
      title: 'Cancel this show?',
      message: 'All 214 ticket holders get a refund.',
      confirmLabel: 'Cancel the show',
      cancelLabel: 'Keep it',
      tone: 'danger',
    });
    toast(yes ? 'Show cancelled' : 'The show goes on');
  };
  return (
    <Demo
      id="overlays"
      title="Overlays"
      about="Menu, popover, tooltip, sheet and confirm dialog. On a phone the sheet closes with a swipe down."
      code={`const menu = useGlassMenu();
<GlassButton {...menu.trigger}>Actions</GlassButton>
<GlassMenu {...menu.menu}>
  <GlassMenuItem onSelect={copy}>Copy link</GlassMenuItem>
</GlassMenu>

const popover = useGlassPopover();
<GlassButton {...popover.trigger}>Filter</GlassButton>
<GlassPopover {...popover.popover}>…</GlassPopover>

<GlassTooltip content="Copy the link">
  <GlassButton aria-label="Copy"><CopyIcon /></GlassButton>
</GlassTooltip>`}
    >
      <div className="row">
        <GlassButton {...menu.trigger}>Actions</GlassButton>
        <GlassMenu {...menu.menu}>
          <GlassMenuItem icon={<Copy />} onSelect={() => toast('You chose to copy the link')}>
            Copy link
          </GlassMenuItem>
          <GlassMenuItem icon={<User />} disabled>
            Share with a guest
          </GlassMenuItem>
          <GlassMenuSeparator />
          <GlassMenuItem icon={<Trash />} tone="danger" onSelect={cancel}>
            Cancel the show
          </GlassMenuItem>
        </GlassMenu>
        <GlassButton {...popover.trigger}>Filter</GlassButton>
        <GlassPopover {...popover.popover}>
          <GlassSwitch label="Only seats with a full view" position="end" />
          <GlassSlider
            label="Up to"
            min={10}
            max={90}
            step={5}
            defaultValue={45}
            showValue
            formatValue={(n) => `€${n}`}
          />
          <GlassButton variant="primary" size="sm" block onClick={popover.close}>
            Show seats
          </GlassButton>
        </GlassPopover>
        <GlassTooltip content="Copy the link to this show">
          <GlassButton aria-label="Copy link" onClick={() => toast('You chose to copy the link')}>
            <Copy />
          </GlassButton>
        </GlassTooltip>
      </div>
      <div className="row">
        <GlassButton onClick={() => setSheet(true)}>Open sheet</GlassButton>
        <GlassButton variant="danger-outline" onClick={cancel}>
          Cancel the show
        </GlassButton>
      </div>
      <GlassSheet
        open={sheet}
        onClose={() => setSheet(false)}
        eyebrow="Friday 20:00"
        title="Doors and running times"
        footer={
          <GlassButton variant="primary" block onClick={() => setSheet(false)}>
            Done
          </GlassButton>
        }
      >
        <p>Doors open at 19:15. The first half runs 55 minutes, the interval 20, the second 50.</p>
        <p>Latecomers are seated at the first pause in the programme.</p>
      </GlassSheet>
      {dialog}
    </Demo>
  );
}

function Status() {
  const [sold, setSold] = useState(148);
  return (
    <Demo
      id="status"
      title="Status"
      about="Progress, spinner, skeleton and toasts. They hold still when the system asks for less motion."
      code={`<GlassProgress label="Sold" value={148} max={214} showValue />
<GlassProgress label="Printing" />
<GlassSpinner label="Loading seats" />
<GlassSkeleton lines={3} />
toast.success('Seat sold');`}
    >
      <GlassProgress
        label="Sold"
        value={sold}
        max={214}
        showValue
        formatValue={(value, max) => `${value} of ${max}`}
      />
      <GlassProgress label="Printing tickets" />
      <div>
        <GlassSkeleton lines={3} />
      </div>
      <div className="row">
        <GlassButton
          variant="soft"
          onClick={() => {
            setSold((n) => Math.min(214, n + 11));
            toast.success('11 seats sold');
          }}
        >
          Sell 11 seats
        </GlassButton>
        <GlassButton onClick={() => toast.error('The printer is out of paper')}>
          Show an error
        </GlassButton>
        <GlassSpinner size={24} />
      </div>
    </Demo>
  );
}

const PLACES = [
  { id: 'home', label: 'Tonight', icon: <Home /> },
  { id: 'search', label: 'Search', icon: <Search /> },
  { id: 'alerts', label: 'Alerts', icon: <Bell />, badge: 3, badgeLabel: '3 unread' },
  { id: 'account', label: 'Account', icon: <User /> },
];

function Navigation() {
  const [tab, setTab] = useState('cast');
  const [place, setPlace] = useState('home');
  return (
    <Demo
      id="navigation"
      title="Tabs, tab bar, accordion"
      about="Panels of one page, places in an app, and answers that open in place."
      code={`<GlassTabBar label="Main" floating>
  <GlassTabBarItem as={Link} to="/" label="Tonight" icon={<Home />} active />
  <GlassTabBarItem as={Link} to="/alerts" label="Alerts" icon={<Bell />}
    badge={3} badgeLabel="3 unread" />
</GlassTabBar>

<GlassAccordion type="single">
  <GlassAccordionItem title="Can I bring a bag?">…</GlassAccordionItem>
</GlassAccordion>`}
    >
      <GlassTabs value={tab} onChange={setTab} label="About the show">
        <GlassTabList fill>
          <GlassTab value="cast">Cast</GlassTab>
          <GlassTab value="crew">Crew</GlassTab>
          <GlassTab value="venue">Venue</GlassTab>
        </GlassTabList>
        <GlassTabPanel value="cast">Four players, eleven parts.</GlassTabPanel>
        <GlassTabPanel value="crew">Light, sound and one very tall ladder.</GlassTabPanel>
        <GlassTabPanel value="venue">214 seats, two of them behind a pillar.</GlassTabPanel>
      </GlassTabs>
      <div className="on-colour">
        <GlassTabBar label="Example app">
          {PLACES.map(({ id, ...item }) => (
            <GlassTabBarItem
              key={id}
              as="button"
              type="button"
              active={place === id}
              onClick={() => setPlace(id)}
              {...item}
            />
          ))}
        </GlassTabBar>
      </div>
      <GlassAccordion type="single" className="glass">
        <GlassAccordionItem title="Can I bring a bag?">
          Up to the size of a rucksack. Larger ones go to the cloakroom.
        </GlassAccordionItem>
        <GlassAccordionItem title="Is there step-free access?">
          Yes, through the side door on Mill Lane.
        </GlassAccordionItem>
      </GlassAccordion>
    </Demo>
  );
}

export function Gallery() {
  // A link to a component (#fields) works although the page is drawn by script.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return (
    <div className="gallery">
      <Buttons />
      <Choices />
      <Overlays />
      <Navigation />
      <Fields />
      <Ranges />
      <Status />
    </div>
  );
}
