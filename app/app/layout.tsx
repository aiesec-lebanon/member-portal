import { ChevronUp, Ellipsis, Eye, LogOut } from "lucide-react";
import type { Metadata } from "next";

import { NavLink } from "@/components/app/NavLink";
import { Brand } from "@/components/ui/Brand";
import { buttonClass } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { requireActor } from "@/lib/auth/server";
import { viewAsEnabled } from "@/lib/auth/view-as";
import { newBugCount } from "@/lib/data/bugs";
import { getMyProfile } from "@/lib/data/profile";
import { toScoreCount } from "@/lib/data/recruitment/interviews";
import { toursSeen } from "@/lib/data/tours";
import { initials, officeLabel, termOf } from "@/lib/format";

import { signOutAction } from "./actions";
import { navFor, phoneTabs, recruits } from "./nav";
import { TourButton, TourProvider } from "./PageTour";
import { UsageBeacon } from "./UsageBeacon";

export const metadata: Metadata = { title: { default: "Member portal", template: "%s | Member portal" } };

function SignOutButton({ withLabel = false }: { withLabel?: boolean }) {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className={buttonClass({ variant: "ghost", size: "sm", icon: !withLabel })}
        aria-label={withLabel ? undefined : "Sign out"}
      >
        <LogOut className="ic" aria-hidden />
        {withLabel && "Sign out"}
      </button>
    </form>
  );
}

// Your own pages, then admin tools: under your name in the sidebar, under the avatar on a phone.
function AccountLinks({ nav }: { nav: ReturnType<typeof navFor> }) {
  return (
    <nav className="account-links" aria-label="Account">
      {nav.account.map((item) => (
        <NavLink key={item.href} href={item.href} icon={item.icon} exact={item.exact} also={item.also}>
          {item.label}
        </NavLink>
      ))}
      {nav.admin.length > 0 && <h2>Admin</h2>}
      {nav.admin.map((item) => (
        <NavLink key={item.href} href={item.href} icon={item.icon} exact={item.exact} also={item.also} count={item.count} counted={item.counted}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const actor = await requireActor();
  const me = await getMyProfile(actor);
  const lead = me.positions.find((p) => p.current) ?? me.positions[0];
  const role = actor.standing === "alumni" ? "Alumni" : (lead?.title ?? "Member");
  const scope = lead ? officeLabel(lead.office) : "AIESEC in Lebanon";
  const term = lead?.current && lead.startsOn ? `Term ${termOf(lead.startsOn)}` : null;
  const [toScore, newBugs, seen] = await Promise.all([recruits(actor) ? toScoreCount(actor) : 0, newBugCount(actor), actor.viewing ? [] : toursSeen(actor.personId)]);
  const nav = navFor(actor, { toScore, newBugs, viewAs: viewAsEnabled() });
  const avatar = initials(me.fullName);
  const phone = phoneTabs(nav.main);

  return (
    <TourProvider seen={seen} record={!actor.viewing}>
      <UsageBeacon />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="mobile-bar">
        <Brand href="/app" />
        <TourButton />
        <details className="account">
          <summary className="avatar avatar-blue">
            <span aria-hidden="true">{avatar}</span>
            <span className="sr-only">Your account</span>
          </summary>
          <div className="card account-menu">
            <p>
              <strong>{me.fullName}</strong>
              {role}
            </p>
            <AccountLinks nav={nav} />
            <div className="account-actions">
              <ThemeToggle />
              <SignOutButton withLabel />
            </div>
          </div>
        </details>
      </header>
      <div className="app">
        <nav className="side-nav" aria-label="Main">
          <div className="side-top">
            <Brand href="/app" />
            <div className="side-tools">
              <TourButton />
              <ThemeToggle />
            </div>
          </div>
          <div className="scope">
            <span>
              {scope}
              {term && <small>{term}</small>}
            </span>
          </div>
          <div className="nav-group">
            {nav.main.map((item) => (
              <NavLink key={item.href} href={item.href} icon={item.icon} exact={item.exact} also={item.also} count={item.count} counted={item.counted}>
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="me">
            <details className="me-menu">
              <summary>
                <span className="avatar avatar-blue" aria-hidden="true">
                  {avatar}
                </span>
                <span className="me-name">
                  <strong>{me.fullName}</strong>
                  {role}
                </span>
                <ChevronUp className="ic" aria-hidden />
              </summary>
              <div className="card me-links">
                <AccountLinks nav={nav} />
              </div>
            </details>
            <SignOutButton />
          </div>
        </nav>
        <main id="main" className="main" tabIndex={-1}>
          {actor.viewing && (
            <div className="alert alert-warning view-as" role="status">
              <Eye className="ic" aria-hidden />
              <p>
                Viewing as <strong>{actor.viewing}</strong>. Read-only.
              </p>
              <form action="/app/view-as/exit" method="post">
                <button type="submit" className={buttonClass({ variant: "secondary", size: "sm" })}>
                  Exit
                </button>
              </form>
            </div>
          )}
          {children}
        </main>
      </div>
      {nav.main.length > 1 && (
        <nav className="tabbar" aria-label="Main">
          {phone.tabs.map((item) => (
            <NavLink key={item.href} href={item.href} icon={item.icon} exact={item.exact} also={item.also}>
              {item.label}
            </NavLink>
          ))}
          {phone.more.length > 0 && (
            <details className="tab-more">
              <summary>
                <Ellipsis className="ic" aria-hidden />
                More
              </summary>
              <div className="card more-menu">
                <div className="account-links">
                  {phone.more.map((item) => (
                    <NavLink key={item.href} href={item.href} icon={item.icon} exact={item.exact} also={item.also} count={item.count} counted={item.counted}>
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            </details>
          )}
        </nav>
      )}
    </TourProvider>
  );
}
