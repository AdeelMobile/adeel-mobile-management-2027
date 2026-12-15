import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Activity, ArrowDownToLine, BarChart3, Boxes, CheckCircle2, ChevronDown,
  CircleHelp, ClipboardList, CreditCard, LayoutDashboard, LogOut, Menu,
  Package, Search, Settings, ShieldCheck, ShoppingBag, ShoppingCart,
  Smartphone, Users, Wallet, X
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { hasSupabaseConfig, supabase } from "./lib/supabase";
import { can, loadAccessProfile, type AccessProfile } from "./lib/access";

type Department = "Sale" | "POS" | "Settings";
type Product = { id: string; model_name: string; product_code?: string | null; retail_price?: number | null; sell_price?: number | null; status?: string | null; brand_id?: number | null };
type Brand = { id: number; brand: string | null; is_active?: boolean | null };
type Verification = { id: number; customer_name?: string | null; name?: string | null; product_name?: string | null; status?: string | null; invoice_no?: string | null; created_at?: string | null };

const money = (value?: number | null) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(value || 0));

const nav: Record<Department, { label: string; icon: typeof LayoutDashboard; items: { label: string; icon: typeof LayoutDashboard }[] }> = {
  Sale: { label: "Sale Department", icon: ShoppingBag, items: [
    { label: "Overview", icon: LayoutDashboard }, { label: "Users", icon: Users },
    { label: "Verifications", icon: ShieldCheck }, { label: "Sales Records", icon: ClipboardList },
    { label: "Performance", icon: BarChart3 }
  ]},
  POS: { label: "POS Department", icon: ShoppingCart, items: [
    { label: "POS Overview", icon: LayoutDashboard }, { label: "New Sale", icon: CreditCard },
    { label: "Products & Stock", icon: Boxes }, { label: "Purchases", icon: Package },
    { label: "Suppliers", icon: Users }, { label: "Returns", icon: ArrowDownToLine }
  ]},
  Settings: { label: "System Settings", icon: Settings, items: [
    { label: "General Settings", icon: Settings }, { label: "Users & Permissions", icon: ShieldCheck },
    { label: "Activity Log", icon: Activity }, { label: "Help & About", icon: CircleHelp }
  ]}
};

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accessProfile, setAccessProfile] = useState<AccessProfile | null>(null);
  const [accessError, setAccessError] = useState("");
  const [department, setDepartment] = useState<Department>("Sale");
  const [page, setPage] = useState("Overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dataError, setDataError] = useState("");
  const [brands, setBrands] = useState<Brand[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setAccessProfile(null); setAccessError(""); return; }
    let alive = true;
    loadAccessProfile(session.user.id).then(profile => { if (alive) { setAccessProfile(profile); setAccessError(""); } }).catch(error => { if (alive) { setAccessProfile(null); setAccessError(error instanceof Error ? error.message : "Account access could not be verified."); } });
    return () => { alive = false; };
  }, [session]);

  useEffect(() => {
    if (!session || !supabase || !accessProfile) return;
    let alive = true;
    async function load() {
      setDataError("");
      const [brandRes, productRes, verificationRes] = await Promise.all([
        supabase!.from("brands").select("id,brand,is_active").order("brand"),
        supabase!.from("products").select("id,model_name,product_code,retail_price,sell_price,status,brand_id").order("model_name").limit(100),
        supabase!.from("verifications").select("id,customer_name,name,product_name,status,invoice_no,created_at").order("created_at", { ascending: false }).limit(100)
      ]);
      if (!alive) return;
      if (brandRes.error || productRes.error || verificationRes.error) {
        setDataError([brandRes.error, productRes.error, verificationRes.error].filter(Boolean).map(e => e!.message).join(" • "));
      }
      setBrands(brandRes.data || []);
      setProducts(productRes.data || []);
      setVerifications(verificationRes.data || []);
    }
    void load();
    return () => { alive = false; };
  }, [session, accessProfile]);

  const filteredProducts = useMemo(() => products.filter(p => p.model_name.toLowerCase().includes(search.toLowerCase()) || (p.product_code || "").toLowerCase().includes(search.toLowerCase())), [products, search]);
  const filteredVerifications = useMemo(() => verifications.filter(v => (v.status || "").trim().toLowerCase() === "approved" && !v.invoice_no && ((v.customer_name || v.name || "").toLowerCase().includes(search.toLowerCase()) || (v.product_name || "").toLowerCase().includes(search.toLowerCase()))), [verifications, search]);

  async function signIn(e: FormEvent) {
    e.preventDefault(); setBusy(true); setAuthError("");
    if (!supabase) { setAuthError("Supabase configuration missing. Add the publishable/anon key in the deployment environment."); setBusy(false); return; }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setAuthError(error.message);
    setBusy(false);
  }
  async function signOut() { if (supabase) await supabase.auth.signOut(); setSession(null); }
  function goDepartment(next: Department) { setDepartment(next); setPage(nav[next].items[0].label); setMobileNav(false); }

  if (!authReady) return <div className="boot-screen"><div className="brand-mark">AM</div><p>Loading Adeel Mobile…</p></div>;
  if (!session) return <LoginScreen email={email} setEmail={setEmail} password={password} setPassword={setPassword} error={authError} busy={busy} onSubmit={signIn} configured={hasSupabaseConfig} />;

  if (session && accessError) return <div className="login-layout"><div className="login-card"><div className="brand-mark large">AM</div><h1>Account access blocked</h1><p className="muted">{accessError}</p><p className="muted">Please ask the Adeel Mobile administrator to link this Supabase login to an active business account.</p><button className="primary-button full" onClick={signOut}>Sign out</button></div></div>;
  if (!accessProfile) return <div className="boot-screen"><div className="brand-mark">AM</div><p>Checking your permissions…</p></div>;

  const activeNav = nav[department];
  const title = page;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand"><div className="brand-mark">AM</div><div><strong>Adeel Mobile</strong><small>Management 2027</small></div><button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={19}/></button></div>
        <div className="side-label">DEPARTMENTS</div>
        <div className="department-switch">
          {(["Sale", "POS", "Settings"] as Department[]).map(d => {
            const Icon = nav[d].icon;
            return <button key={d} className={department === d ? "department active" : "department"} onClick={() => goDepartment(d)}><Icon size={18}/><span>{d}</span></button>;
          })}
        </div>
        <div className="side-label">{activeNav.label.toUpperCase()}</div>
        <nav className="side-links">
          {activeNav.items.map(item => { const Icon = item.icon; return <button key={item.label} className={page === item.label ? "side-link selected" : "side-link"} onClick={() => { setPage(item.label); setMobileNav(false); }}><Icon size={17}/><span>{item.label}</span></button>; })}
        </nav>
        <div className="sidebar-bottom"><div className="profile-chip"><div className="avatar">{(session.user.email || "A").slice(0,1).toUpperCase()}</div><div className="profile-text"><strong>{session.user.email || "Signed in"}</strong><small>Authenticated account</small></div></div><button className="side-link logout" onClick={signOut}><LogOut size={17}/> Sign out</button></div>
      </aside>
      {mobileNav && <button className="scrim" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
      <main className="main-area">
        <header className="topbar"><button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumbs">Adeel Mobile <span>/</span> {department} <span>/</span> <strong>{title}</strong></div><div className="topbar-right"><span className="live-dot"/> <span className="topbar-status">Connected session</span><button className="icon-button" onClick={signOut} aria-label="Sign out"><LogOut size={18}/></button></div></header>
        <section className="page-wrap">
          <div className="page-heading"><div><p className="eyebrow">{department.toUpperCase()} DEPARTMENT</p><h1>{title}</h1><p className="muted">Adeel Mobile Management 2027</p></div><div className="heading-actions"><span className="date-pill">{new Date().toLocaleDateString("en-PK", {day:"2-digit",month:"short",year:"numeric"})}</span></div></div>
          {dataError && <div className="notice warning"><ShieldCheck size={18}/><div><strong>Database access needs attention</strong><p>{dataError}</p><small>RLS policies remain active. This app will not bypass database security.</small></div></div>}
          {department === "Sale" && <SaleContent page={page} brands={brands} verifications={filteredVerifications} search={search} setSearch={setSearch} onNavigate={setPage}/>}
          {department === "POS" && <PosContent page={page} products={filteredProducts} verifications={filteredVerifications} search={search} setSearch={setSearch} onNavigate={setPage}/>}
          {department === "Settings" && <SettingsContent page={page} userEmail={session.user.email || ""}/>}
        </section>
      </main>
    </div>
  );
}

function LoginScreen(props: {email:string;setEmail:(v:string)=>void;password:string;setPassword:(v:string)=>void;error:string;busy:boolean;onSubmit:(e:FormEvent)=>void;configured:boolean}) {
  return <div className="login-layout"><div className="login-card"><div className="brand-mark large">AM</div><p className="eyebrow">ADEEL MOBILE</p><h1>Management 2027</h1><p className="muted">Sign in to continue to Sale, POS and Settings.</p>{!props.configured && <div className="notice warning compact">Supabase publishable/anon key abhi environment mein set nahi hai.</div>}<form onSubmit={props.onSubmit} className="login-form"><label>Email address<input type="email" autoComplete="username" value={props.email} onChange={e=>props.setEmail(e.target.value)} placeholder="admin@example.com" required/></label><label>Password<input type="password" autoComplete="current-password" value={props.password} onChange={e=>props.setPassword(e.target.value)} placeholder="Enter password" required/></label>{props.error && <div className="form-error">{props.error}</div>}<button className="primary-button full" disabled={props.busy || !props.configured}>{props.busy ? "Signing in…" : "Sign in securely"}</button></form><div className="login-foot"><ShieldCheck size={15}/> Protected by Supabase Authentication and database policies</div></div><div className="login-aside"><div className="aside-orbit"><Smartphone size={54}/></div><h2>One workspace.<br/>Three departments.</h2><p>Separate Sale and POS workflows with shared approved verification lookup during invoice creation.</p></div></div>;
}

function StatCard({label,value,caption,icon:Icon}: {label:string;value:string;caption:string;icon:typeof LayoutDashboard}) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={18}/></span></div><strong>{value}</strong><small>{caption}</small></div>;
}
function SectionHeader({title,description,children}: {title:string;description:string;children?:ReactNode}) { return <div className="section-header"><div><h2>{title}</h2><p>{description}</p></div>{children}</div>; }

function SaleContent({page,brands,verifications,search,setSearch,onNavigate}:{page:string;brands:Brand[];verifications:Verification[];search:string;setSearch:(v:string)=>void;onNavigate:(v:string)=>void}) {
  if (page === "Verifications") return <><SectionHeader title="Approved Verifications" description="Only approved applications are shown here for invoice selection."/><div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search customer or product"/></div><span className="count-pill">{verifications.length} records</span></div><div className="data-table"><div className="table-head"><span>Customer</span><span>Product</span><span>Status</span><span>Invoice</span></div>{verifications.map(v=><div className="table-row" key={v.id}><strong>{v.customer_name || v.name || "—"}</strong><span>{v.product_name || "—"}</span><span><em className={v.status?.toLowerCase().includes("approv") ? "status good":"status"}>{v.status || "—"}</em></span><span>{v.invoice_no || "Awaiting invoice"}</span></div>)}{!verifications.length && <EmptyState text="No verification records available or access is restricted by database policy."/>}</div></>;
  if (page === "Users") return <><SectionHeader title="Sale Users" description="Manage sales accounts, targets, access and brand-wise profit settings."/><div className="notice"><Users size={18}/><div><strong>User management foundation</strong><p>Existing secure role/account records are being mapped before enabling create, PIN reset and permission changes.</p></div></div><div className="stat-grid"><StatCard label="Available brands" value={String(brands.length)} caption="Loaded from existing database" icon={ShoppingBag}/><StatCard label="User access" value="Protected" caption="Role and RLS controlled" icon={ShieldCheck}/></div></>;
  if (page === "Sales Records") return <Placeholder title="Sales Records" description="Sales history, invoice status, returns and sales filters will appear here." icon={ClipboardList}/>;
  if (page === "Performance") return <Placeholder title="User Performance" description="Targets, achieved sales, net sales and profit reporting." icon={BarChart3}/>;
  return <><div className="stat-grid"><StatCard label="Brands" value={String(brands.length)} caption="Existing brand catalogue" icon={ShoppingBag}/><StatCard label="Approved / recent verifications" value={String(verifications.length)} caption="Latest 100 records returned" icon={ShieldCheck}/><StatCard label="Sale workspace" value="Ready" caption="Independent Sale workflow" icon={LayoutDashboard}/></div><div className="content-grid"><div className="panel"><SectionHeader title="Sale Department" description="Sales users, verification approvals and sales performance."/><div className="quick-links"><QuickLink icon={Users} title="Users" text="Accounts, targets and access" onClick={()=>onNavigate("Users")}/><QuickLink icon={ShieldCheck} title="Verifications" text="Review approved applications" onClick={()=>onNavigate("Verifications")}/><QuickLink icon={BarChart3} title="Performance" text="Sales and target reports" onClick={()=>onNavigate("Performance")}/></div></div><div className="panel"><SectionHeader title="Brand catalogue" description="Brands already present in your database."/><div className="brand-list">{brands.slice(0,8).map(b=><div className="brand-row" key={b.id}><span className="brand-dot">{(b.brand||"?").slice(0,1)}</span><strong>{b.brand || "Unnamed brand"}</strong><small>{b.is_active === false ? "Inactive":"Active"}</small></div>)}</div></div></div></>;
}

function PosContent({page,products,verifications,search,setSearch,onNavigate}:{page:string;products:Product[];verifications:Verification[];search:string;setSearch:(v:string)=>void;onNavigate:(v:string)=>void}) {
  if (page === "Products & Stock") return <><SectionHeader title="Products & Stock" description="Existing product catalogue. Inventory quantities are not inferred from product catalogue rows."/><div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search model or product code"/></div><span className="count-pill">{products.length} products</span></div><div className="product-grid">{products.map(p=><div className="product-card" key={p.id}><div className="product-symbol"><Smartphone size={22}/></div><strong>{p.model_name}</strong><small>{p.product_code || "No product code"}</small><div className="product-prices"><span>{money(p.sell_price ?? p.retail_price)}</span><em>{p.status || "Unspecified"}</em></div></div>)}{!products.length && <EmptyState text="No products returned or access is restricted."/>}</div></>;
  if (page === "New Sale") return <><SectionHeader title="New POS Invoice" description="POS billing is independent from Sale records. Select an approved verification only when it is still awaiting an invoice."/><div className="panel"><label className="field-label">Approved verification (optional)<select className="form-select" defaultValue=""><option value="">Walk-in / regular POS customer</option>{verifications.map(v=><option key={v.id} value={v.id}>{v.customer_name || v.name || `Customer #${v.id}`} — {v.product_name || v.product || "Product"}</option>)}</select></label><p className="muted">Only approved applications without an existing invoice are listed. Invoice saving is being connected to a dedicated POS transaction structure so it does not mix with Sale Department records.</p><div className="notice"><ShieldCheck size={18}/><div><strong>{verifications.length} eligible approved verifications</strong><p>Existing approved applications are read from your current database. No verification record is changed by selecting one.</p></div></div></div><Placeholder title="POS invoice workspace" description="Product lines, stock validation, payments and invoice numbering are being connected to the POS workflow." icon={CreditCard}/></>;
  if (page === "Purchases") return <Placeholder title="Purchases" description="Supplier purchases, receiving and purchase history." icon={Package}/>;
  if (page === "Suppliers") return <Placeholder title="Suppliers" description="Supplier directory and supplier balances." icon={Users}/>;
  if (page === "Returns") return <Placeholder title="Returns" description="Sales and purchase return workflows." icon={ArrowDownToLine}/>;
  return <><div className="stat-grid"><StatCard label="Products" value={String(products.length)} caption="Latest 100 catalogue records" icon={Boxes}/><StatCard label="POS workflow" value="Separate" caption="Independent from Sale" icon={ShoppingCart}/><StatCard label="Invoice link" value="Shared" caption="Approved verification selector" icon={ShieldCheck}/></div><div className="panel"><SectionHeader title="POS Department" description="Point of sale, products, purchases, suppliers and returns."/><div className="quick-links"><QuickLink icon={CreditCard} title="New Sale" text="Open the billing workflow" onClick={()=>onNavigate("New Sale")}/><QuickLink icon={Boxes} title="Products & Stock" text="Browse product catalogue" onClick={()=>onNavigate("Products & Stock")}/><QuickLink icon={Package} title="Purchases" text="Receive stock from suppliers" onClick={()=>onNavigate("Purchases")}/></div></div></>;
}

function SettingsContent({page,userEmail}:{page:string;userEmail:string}) {
  if (page === "Activity Log") return <Placeholder title="Activity Log" description="A chronological record of authorized changes and account activity." icon={Activity}/>;
  if (page === "Users & Permissions") return <Placeholder title="Users & Permissions" description="Existing role-based access control will be connected without weakening RLS." icon={ShieldCheck}/>;
  if (page === "Help & About") return <Placeholder title="Help & About" description="App version, support information and usage guidance." icon={CircleHelp}/>;
  return <><div className="panel settings-panel"><SectionHeader title="General Settings" description="Workspace connection and current account details."/><div className="setting-row"><div><strong>Application</strong><small>Adeel Mobile Management 2027</small></div><span className="status good">Active</span></div><div className="setting-row"><div><strong>Supabase project</strong><small>nqihozwbdrvpyalctwbc</small></div><span className="status good">Configured URL</span></div><div className="setting-row"><div><strong>Signed-in account</strong><small>{userEmail}</small></div><span className="status">Authenticated</span></div><div className="setting-row"><div><strong>Departments</strong><small>Sale • POS • Settings</small></div><span className="status good">3 enabled</span></div><div className="setting-row"><div><strong>Security</strong><small>Supabase Auth + existing Row Level Security</small></div><span className="status good">Enforced</span></div></div><div className="notice"><CheckCircle2 size={18}/><div><strong>Existing database preserved</strong><p>No tables, customer records or existing business data have been changed during this setup.</p></div></div></>;
}

function QuickLink({icon:Icon,title,text,onClick}:{icon:typeof LayoutDashboard;title:string;text:string;onClick:()=>void}) { return <button className="quick-link" onClick={onClick}><span className="quick-icon"><Icon size={19}/></span><span><strong>{title}</strong><small>{text}</small></span><ChevronDown className="quick-arrow" size={16}/></button>; }
function Placeholder({title,description,icon:Icon}:{title:string;description:string;icon:typeof LayoutDashboard}) { return <div className="placeholder panel"><span className="placeholder-icon"><Icon size={26}/></span><h2>{title}</h2><p>{description}</p><span className="status">Module setup in progress</span></div>; }
function EmptyState({text}:{text:string}) { return <div className="empty-state">{text}</div>; }

export default App;
