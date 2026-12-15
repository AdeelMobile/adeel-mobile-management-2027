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
type Verification = { id: number; customer_name?: string | null; name?: string | null; father_name?:string|null; contact?:string|null; phone?:string|null; whatsapp?:string|null; cnic?:string|null; address?:string|null; product_name?: string | null; product?:string|null; variant?:string|null; plan?:string|null; months?:number|null; price?:number|null; status?: string | null; invoice_no?: string | null; delivery_status?:string|null; created_at?: string | null; assigned_to?:string|null; rejection_reason?:string|null;advance_amount?:number|null;advance_received?:boolean|null;advance_received_at?:string|null;approved_at?:string|null;approved_by?:string|null;invoice_date?:string|null };
type SaleRecord = {id:number;user_id?:number|null;customer_name?:string|null;product_name?:string|null;sale_amount?:number|null;total_amount?:number|null;discount?:number|null;net_amount?:number|null;sale_date?:string|null;status?:string|null;payment_type?:string|null;payment_method?:string|null;customer_contact?:string|null;customer_id?:string|null;order_reference?:string|null;imei_numbers?:string|null;notes?:string|null};
type Purchase = {id:number;supplier_name?:string|null;quantity?:number|null;cost_price?:number|null;purchase_date?:string|null;is_sold?:boolean|null;brand_name?:string|null;model_name?:string|null};
type Supplier = {id:number;name:string;contact?:string|null};
type ReturnRecord = {id:number;brand_name?:string|null;model_name?:string|null;return_amount?:number|null;reason?:string|null;return_date?:string|null;supplier_name?:string|null};
type AuditRecord = {id:number;action?:string|null;detail?:unknown;created_at?:string|null};
type PosInvoice = {id:string;invoice_no:string;invoice_date:string;customer_name:string;verification_id:number|null;total_amount:number;paid_amount:number;balance_amount:number;payment_status:string;status:string;delivery_status?:string;delivered_at?:string|null};
type PosStockItem = {id:string;product_id?:string|null;variant_id?:number|null;item_name:string;variant_name?:string|null;imei_1?:string|null;quantity:number;purchase_cost:number;selling_price:number;stock_status:string};
type PosPayment = {id:string;invoice_id:string;amount:number;payment_method:string;payment_reference?:string|null;payment_date:string;status:string};
type PosReturn = {id:string;invoice_id:string;invoice_item_id:string;quantity:number;refund_amount:number;reason?:string|null;created_at:string};
type PosInvoiceItem = {id:string;invoice_id:string;item_name:string;variant_name?:string|null;imei_number?:string|null;quantity:number;returned_quantity:number;unit_price:number;line_total:number};
type ImsSetting = {key:string;value:Record<string,unknown>};
type BizRole = {role_key:string;label:string;description?:string|null};
type BizPermission = {permission_key:string;label:string;module:string;description?:string|null};
type BizAccount = {user_id:string;username:string;display_name:string;phone?:string|null;role_key:string;status:string};
type BizUserPermission = {user_id:string;permission_key:string;allowed:boolean};
type SaleUser = {id:number;name?:string|null;shop_name?:string|null;address?:string|null;contact?:string|null;whatsapp?:string|null;sale_target?:number|null;daily_sale_target?:number|null;status?:string|null;active?:boolean|null;auth_user_id?:string|null;login_username?:string|null};

const money = (value?: number | null) => new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(value || 0));

const nav: Record<Department, { label: string; icon: typeof LayoutDashboard; items: { label: string; icon: typeof LayoutDashboard }[] }> = {
  Sale: { label: "Sale Department", icon: ShoppingBag, items: [
    { label: "Overview", icon: LayoutDashboard }, { label: "Users", icon: Users },
    { label: "Verifications", icon: ShieldCheck }, { label: "Verification Settings", icon: Settings }, { label: "Sales Records", icon: ClipboardList },
    { label: "Performance", icon: BarChart3 }
  ]},
  POS: { label: "POS Department", icon: ShoppingCart, items: [
    { label: "POS Overview", icon: LayoutDashboard }, { label: "New Sale", icon: CreditCard },
    { label: "Invoices", icon: ClipboardList }, { label: "Payments", icon: Wallet }, { label: "Customer Returns", icon: ArrowDownToLine }, { label: "Products & Stock", icon: Boxes }, { label: "Receive Stock", icon: Package }, { label: "Purchases", icon: Package },
    { label: "Suppliers", icon: Users }, { label: "Returns", icon: ArrowDownToLine }
  ]},
  Settings: { label: "System Settings", icon: Settings, items: [
    { label: "General Settings", icon: Settings }, { label: "Users & Permissions", icon: ShieldCheck },
    { label: "Activity Log", icon: Activity }, { label: "Help & About", icon: CircleHelp }
  ]}
};

function canOpenDepartment(profile: AccessProfile | null, d: Department) {
  if (d === "Sale") return can(profile, "dashboard.view", "sales.create", "sales.view_all", "sales.view_own", "verification.review", "verification.view_own", "users.view");
  if (d === "POS") return can(profile, "pos.access", "inventory.view", "purchases.manage", "suppliers.manage");
  return can(profile, "users.permissions", "users.view", "audit.view", "accounting.manage");
}

function visibleItems(d: Department, profile: AccessProfile | null) {
  const allowed: Record<Department, string[]> = {
    Sale: [
      ...(can(profile, "dashboard.view") ? ["Overview"] : []),
      ...(can(profile, "users.view") ? ["Users"] : []),
      ...(can(profile, "verification.review", "verification.view_own") ? ["Verifications"] : []),
      ...(can(profile, "verification.forms.manage") ? ["Verification Settings"] : []),
      ...(can(profile, "sales.view_all", "sales.view_own") ? ["Sales Records"] : []),
      ...(can(profile, "reports.view_all", "reports.view_own") ? ["Performance"] : [])
    ],
    POS: [
      ...(can(profile, "pos.access") ? ["POS Overview", "New Sale", "Invoices", "Payments", "Customer Returns"] : []),
      ...(can(profile, "inventory.view") ? ["Products & Stock"] : []),
      ...(can(profile, "inventory.manage", "purchases.manage") ? ["Receive Stock"] : []),
      ...(can(profile, "purchases.manage") ? ["Purchases", "Returns"] : []),
      ...(can(profile, "suppliers.manage") ? ["Suppliers"] : [])
    ],
    Settings: [
      ...(can(profile, "accounting.manage") ? ["General Settings"] : []),
      ...(can(profile, "users.permissions", "users.view") ? ["Users & Permissions"] : []),
      ...(can(profile, "audit.view") ? ["Activity Log"] : []),
      "Help & About"
    ]
  };
  return nav[d].items.filter(item => allowed[d].includes(item.label));
}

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
  const [salesRecords, setSalesRecords] = useState<SaleRecord[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([]);
  const [posInvoices, setPosInvoices] = useState<PosInvoice[]>([]);
  const [posStock, setPosStock] = useState<PosStockItem[]>([]);
  const [posPayments, setPosPayments] = useState<PosPayment[]>([]);
  const [posReturns, setPosReturns] = useState<PosReturn[]>([]);
  const [imsSettings, setImsSettings] = useState<ImsSetting[]>([]);
  const [bizRoles,setBizRoles]=useState<BizRole[]>([]);
  const [bizPermissions,setBizPermissions]=useState<BizPermission[]>([]);
  const [bizAccounts,setBizAccounts]=useState<BizAccount[]>([]);
  const [bizUserPermissions,setBizUserPermissions]=useState<BizUserPermission[]>([]);
  const [saleUsers,setSaleUsers]=useState<SaleUser[]>([]);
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
    if (!accessProfile || canOpenDepartment(accessProfile, department)) return;
    const first = (["Sale", "POS", "Settings"] as Department[]).find(d => canOpenDepartment(accessProfile, d));
    if (first) {
      setDepartment(first);
      setPage(visibleItems(first, accessProfile)[0]?.label || "Help & About");
    }
  }, [accessProfile, department]);

  useEffect(() => {
    if (!session || !supabase || !accessProfile) return;
    let alive = true;
    async function load() {
      setDataError("");
      const saleUsersPromise = can(accessProfile,"users.view")
        ? supabase!.rpc("get_sale_users")
        : can(accessProfile,"sales.view_own") ? supabase!.rpc("get_my_sale_profile")
        : Promise.resolve({data:[],error:null});
      const verificationPromise = can(accessProfile,"verification.review")
        ? supabase!.from("verifications").select("id,customer_name,name,father_name,contact,phone,whatsapp,cnic,address,product_name,product,variant,plan,months,price,advance_amount,advance_received,advance_received_at,approved_at,approved_by,invoice_no,invoice_date,delivery_status,created_at,assigned_to,rejection_reason").order("created_at", { ascending: false }).limit(100)
        : can(accessProfile,"pos.access") ? supabase!.rpc("get_pos_approved_verifications")
        : can(accessProfile,"verification.view_own") ? supabase!.rpc("get_my_verifications")
        : Promise.resolve({data:[],error:null});
      const [brandRes, productRes, verificationRes, salesRes, purchaseRes, supplierRes, returnRes, auditRes, posInvoiceRes, posStockRes, posPaymentRes, posReturnRes, imsSettingsRes, rolesRes, permissionsRes, accountsRes, userPermissionsRes, saleUsersRes] = await Promise.all([
        supabase!.from("brands").select("id,brand,is_active").order("brand"),
        supabase!.from("products").select("id,model_name,product_code,retail_price,sell_price,status,brand_id").order("model_name"),
        verificationPromise,
        supabase!.from("sales_records").select("*").order("created_at", { ascending: false }).limit(100),
        supabase!.from("purchases").select("*").order("created_at", { ascending: false }).limit(100),
        supabase!.from("suppliers").select("*").order("name"),
        supabase!.from("purchase_returns").select("*").order("created_at", { ascending: false }).limit(100),
        supabase!.from("ims_audit_log").select("*").order("created_at", { ascending: false }).limit(100),
        supabase!.from("pos_invoices").select("id,invoice_no,invoice_date,customer_name,verification_id,total_amount,paid_amount,balance_amount,payment_status,status,delivery_status,delivered_at").order("created_at", { ascending: false }).limit(100),
        supabase!.from("pos_stock_items").select("id,product_id,variant_id,item_name,variant_name,imei_1,quantity,purchase_cost,selling_price,stock_status").order("created_at", { ascending: false }).limit(200),
        supabase!.from("pos_payments").select("id,invoice_id,amount,payment_method,payment_reference,payment_date,status").order("payment_date",{ascending:false}).limit(200),
        supabase!.from("pos_stock_returns").select("id,invoice_id,invoice_item_id,quantity,refund_amount,reason,created_at").order("created_at",{ascending:false}).limit(100),
        supabase!.from("ims_settings").select("key,value").in("key",["calc","profit"]),
        supabase!.from("biz_roles").select("role_key,label,description").order("label"),
        supabase!.from("biz_permissions").select("permission_key,label,module,description").order("module,permission_key"),
        supabase!.from("biz_user_accounts").select("user_id,username,display_name,phone,role_key,status").order("display_name"),
        supabase!.from("biz_user_permissions").select("user_id,permission_key,allowed"),
        saleUsersPromise
      ]);
      if (!alive) return;
      const errors = [brandRes, productRes, verificationRes, salesRes, purchaseRes, supplierRes, returnRes, auditRes, posInvoiceRes, posStockRes, posPaymentRes, posReturnRes, imsSettingsRes, rolesRes, permissionsRes, accountsRes, userPermissionsRes, saleUsersRes]
        .filter(result => result.error)
        .map(result => result.error!.message);
      setDataError(errors.join(" • "));
      setBrands(brandRes.data || []);
      setProducts(productRes.data || []);
      setVerifications(verificationRes.data || []);
      setSalesRecords(salesRes.data || []);
      setPurchases(purchaseRes.data || []);
      setSuppliers(supplierRes.data || []);
      setReturns(returnRes.data || []);
      setAuditRecords(auditRes.data || []);
      setPosInvoices(posInvoiceRes.data || []);
      setPosStock(posStockRes.data || []);
      setPosPayments(posPaymentRes.data || []);
      setPosReturns(posReturnRes.data || []);
      setImsSettings(imsSettingsRes.data || []);
      setBizRoles(rolesRes.data || []);
      setBizPermissions(permissionsRes.data || []);
      setBizAccounts(accountsRes.data || []);
      setBizUserPermissions(userPermissionsRes.data || []);
      setSaleUsers(saleUsersRes.data || []);
    }
    void load();
    return () => { alive = false; };
  }, [session, accessProfile]);

  const filteredProducts = useMemo(() => products.filter(p => p.model_name.toLowerCase().includes(search.toLowerCase()) || (p.product_code || "").toLowerCase().includes(search.toLowerCase())), [products, search]);
  const filteredVerifications = useMemo(() => verifications.filter(v => (v.status || "").trim().toLowerCase() === "approved" && !v.invoice_no && !posInvoices.some(i=>i.verification_id===v.id) && ((v.customer_name || v.name || "").toLowerCase().includes(search.toLowerCase()) || (v.product_name || "").toLowerCase().includes(search.toLowerCase()))), [verifications, posInvoices, search]);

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

  const visibleDepartments = (["Sale", "POS", "Settings"] as Department[]).filter(d => canOpenDepartment(accessProfile, d));
  const activeNav = nav[department];
  const departmentItems = visibleItems(department, accessProfile);
  const title = page;
  if (!visibleDepartments.length) return <div className="login-layout"><div className="login-card"><h1>No department access</h1><p className="muted">Your account is signed in, but no Sale, POS or Settings permission is assigned. Ask the administrator to update your access.</p><button className="primary-button full" onClick={signOut}>Sign out</button></div></div>;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand"><div className="brand-mark">AM</div><div><strong>Adeel Mobile</strong><small>Management 2027</small></div><button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={19}/></button></div>
        <div className="side-label">DEPARTMENTS</div>
        <div className="department-switch">
          {visibleDepartments.map(d => {
            const Icon = nav[d].icon;
            return <button key={d} className={department === d ? "department active" : "department"} onClick={() => goDepartment(d)}><Icon size={18}/><span>{d}</span></button>;
          })}
        </div>
        <div className="side-label">{activeNav.label.toUpperCase()}</div>
        <nav className="side-links">
          {departmentItems.map(item => { const Icon = item.icon; return <button key={item.label} className={page === item.label ? "side-link selected" : "side-link"} onClick={() => { setPage(item.label); setMobileNav(false); }}><Icon size={17}/><span>{item.label}</span></button>; })}
        </nav>
        <div className="sidebar-bottom"><div className="profile-chip"><div className="avatar">{(session.user.email || "A").slice(0,1).toUpperCase()}</div><div className="profile-text"><strong>{session.user.email || "Signed in"}</strong><small>Authenticated account</small></div></div><button className="side-link logout" onClick={signOut}><LogOut size={17}/> Sign out</button></div>
      </aside>
      {mobileNav && <button className="scrim" aria-label="Close menu" onClick={() => setMobileNav(false)} />}
      <main className="main-area">
        <header className="topbar"><button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumbs">Adeel Mobile <span>/</span> {department} <span>/</span> <strong>{title}</strong></div><div className="topbar-right"><span className="live-dot"/> <span className="topbar-status">Connected session</span><button className="icon-button" onClick={signOut} aria-label="Sign out"><LogOut size={18}/></button></div></header>
        <section className="page-wrap">
          <div className="page-heading"><div><p className="eyebrow">{department.toUpperCase()} DEPARTMENT</p><h1>{title}</h1><p className="muted">Adeel Mobile Management 2027</p></div><div className="heading-actions"><span className="date-pill">{new Date().toLocaleDateString("en-PK", {day:"2-digit",month:"short",year:"numeric"})}</span></div></div>
          {dataError && <div className="notice warning"><ShieldCheck size={18}/><div><strong>Database access needs attention</strong><p>{dataError}</p><small>RLS policies remain active. This app will not bypass database security.</small></div></div>}
          {department === "Sale" && <SaleContent page={page} brands={brands} verifications={filteredVerifications} allVerifications={verifications} salesRecords={salesRecords} posInvoices={posInvoices} posPayments={posPayments} saleUsers={saleUsers} accounts={bizAccounts} canCreateSales={can(accessProfile,"sales.create")} canReviewVerifications={can(accessProfile,"verification.review")} canAssignVerifications={can(accessProfile,"verification.assign","verification.review")} canStartVerifications={can(accessProfile,"verification.start","verification.review")} canApproveVerifications={can(accessProfile,"verification.approve","verification.review")} canRejectVerifications={can(accessProfile,"verification.reject","verification.review")} canManageUsers={can(accessProfile,"users.update")} canCreateUsers={can(accessProfile,"users.create")} search={search} setSearch={setSearch} onNavigate={setPage} onRefreshVerifications={async()=>{const res=can(accessProfile,"verification.review")?await supabase!.from("verifications").select("id,customer_name,name,father_name,contact,phone,whatsapp,cnic,address,product_name,product,variant,plan,months,price,advance_amount,advance_received,advance_received_at,approved_at,approved_by,invoice_no,invoice_date,delivery_status,created_at,assigned_to,rejection_reason").order("created_at",{ascending:false}).limit(100):can(accessProfile,"pos.access")?await supabase!.rpc("get_pos_approved_verifications"):await supabase!.rpc("get_my_verifications");if(res.data)setVerifications(res.data as Verification[]);}} onRefreshUsers={async()=>{const [a,u]=await Promise.all([supabase!.from("biz_user_accounts").select("user_id,username,display_name,phone,role_key,status").order("display_name"),supabase!.rpc("get_sale_users")]);if(a.data)setBizAccounts(a.data);if(u.data)setSaleUsers(u.data);}} onRefreshSales={async()=>{const r=await supabase!.from("sales_records").select("*").order("created_at",{ascending:false}).limit(100);if(r.data)setSalesRecords(r.data as SaleRecord[]);}}/>}
          {department === "POS" && <PosContent page={page} products={filteredProducts} verifications={filteredVerifications.filter(v => !posInvoices.some(i => i.verification_id === v.id))} purchases={purchases} suppliers={suppliers} returns={returns} invoices={posInvoices} stock={posStock} payments={posPayments} customerReturns={posReturns} search={search} setSearch={setSearch} onNavigate={setPage} onRefresh={async()=>{const verificationRefresh = can(accessProfile,"verification.review")?supabase!.from("verifications").select("id,customer_name,name,father_name,contact,phone,whatsapp,cnic,address,product_name,product,variant,plan,months,price,advance_amount,advance_received,advance_received_at,approved_at,approved_by,invoice_no,invoice_date,delivery_status,created_at,assigned_to,rejection_reason").order("created_at",{ascending:false}).limit(100):supabase!.rpc("get_pos_approved_verifications");const [ir,sr,pr,rr,vr]=await Promise.all([supabase!.from("pos_invoices").select("id,invoice_no,invoice_date,customer_name,verification_id,total_amount,paid_amount,balance_amount,payment_status,status,delivery_status,delivered_at").order("created_at",{ascending:false}).limit(100),supabase!.from("pos_stock_items").select("id,product_id,variant_id,item_name,variant_name,imei_1,quantity,purchase_cost,selling_price,stock_status").order("created_at",{ascending:false}).limit(200),supabase!.from("pos_payments").select("id,invoice_id,amount,payment_method,payment_reference,payment_date,status").order("payment_date",{ascending:false}).limit(200),supabase!.from("pos_stock_returns").select("id,invoice_id,invoice_item_id,quantity,refund_amount,reason,created_at").order("created_at",{ascending:false}).limit(100),verificationRefresh]);if(!ir.error)setPosInvoices(ir.data||[]);if(!sr.error)setPosStock(sr.data||[]);if(!pr.error)setPosPayments(pr.data||[]);if(!rr.error)setPosReturns(rr.data||[]);if(!vr.error)setVerifications(vr.data as Verification[]||[]);}}/>}
          {department === "Settings" && <SettingsContent page={page} userEmail={session.user.email || ""} auditRecords={auditRecords} settings={imsSettings} roles={bizRoles} permissions={bizPermissions} accounts={bizAccounts} userPermissions={bizUserPermissions} currentUserId={session.user.id} onSave={async(key,value)=>{const {error}=await supabase!.rpc("ims_update_setting",{p_key:key,p_value:value});if(error)throw error;setImsSettings(prev=>prev.map(x=>x.key===key?{key,value}:x));}} onSaveRole={async(userId,roleKey)=>{const {error}=await supabase!.from("biz_user_accounts").update({role_key:roleKey}).eq("user_id",userId);if(error)throw error;setBizAccounts(prev=>prev.map(a=>a.user_id===userId?{...a,role_key:roleKey}:a));}} onTogglePermission={async(userId,key,allowed)=>{const {error}=await supabase!.from("biz_user_permissions").upsert({user_id:userId,permission_key:key,allowed,granted_by:session.user.id},{onConflict:"user_id,permission_key"});if(error)throw error;setBizUserPermissions(prev=>[...prev.filter(p=>!(p.user_id===userId&&p.permission_key===key)),{user_id:userId,permission_key:key,allowed}]);}} onClearPermission={async(userId,key)=>{const {error}=await supabase!.from("biz_user_permissions").delete().eq("user_id",userId).eq("permission_key",key);if(error)throw error;setBizUserPermissions(prev=>prev.filter(p=>!(p.user_id===userId&&p.permission_key===key)));}}/>}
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

function SaleContent({page,brands,verifications,allVerifications,salesRecords,posInvoices,posPayments,saleUsers,accounts,canCreateSales,canReviewVerifications,canAssignVerifications,canStartVerifications,canApproveVerifications,canRejectVerifications,canManageUsers,canCreateUsers,search,setSearch,onNavigate,onRefreshVerifications,onRefreshUsers,onRefreshSales}:{page:string;brands:Brand[];verifications:Verification[];allVerifications:Verification[];salesRecords:SaleRecord[];posInvoices:PosInvoice[];posPayments:PosPayment[];saleUsers:SaleUser[];accounts:BizAccount[];canCreateSales:boolean;canReviewVerifications:boolean;canAssignVerifications:boolean;canStartVerifications:boolean;canApproveVerifications:boolean;canRejectVerifications:boolean;canManageUsers:boolean;canCreateUsers:boolean;search:string;setSearch:(v:string)=>void;onNavigate:(v:string)=>void;onRefreshVerifications:()=>Promise<void>;onRefreshUsers:()=>Promise<void>;onRefreshSales:()=>Promise<void>}) {
  const [startDate,setStartDate]=useState("");
  const [endDate,setEndDate]=useState("");
  const [selectedUser,setSelectedUser]=useState("all");
  const [selectedVerification,setSelectedVerification]=useState<Verification|null>(null);
  const [reviewChecklist,setReviewChecklist]=useState<Record<string,boolean>>({});
  const [reviewHistory,setReviewHistory]=useState<any[]>([]);
  const [reviewNotes,setReviewNotes]=useState<any[]>([]);
  const [reviewNote,setReviewNote]=useState("");
  const [reviewAssignee,setReviewAssignee]=useState("");
  const [reviewBusy,setReviewBusy]=useState(false);
  const [reviewMessage,setReviewMessage]=useState("");
  const [selectedSaleRecord,setSelectedSaleRecord]=useState<SaleRecord|null>(null);
  const [saleInvoiceCustomer,setSaleInvoiceCustomer]=useState("");
  const [saleInvoiceContact,setSaleInvoiceContact]=useState("");
  const [saleInvoiceProduct,setSaleInvoiceProduct]=useState("");
  const [saleInvoiceVerification,setSaleInvoiceVerification]=useState("");
  const [saleInvoiceTotal,setSaleInvoiceTotal]=useState("");
  const [saleInvoiceDiscount,setSaleInvoiceDiscount]=useState("0");
  const [saleInvoiceImei,setSaleInvoiceImei]=useState("");
  const [saleInvoiceNotes,setSaleInvoiceNotes]=useState("");
  const [saleInvoicePayment,setSaleInvoicePayment]=useState("Cash");
  const [saleInvoiceBusy,setSaleInvoiceBusy]=useState(false);
  const [saleInvoiceMessage,setSaleInvoiceMessage]=useState("");
  const [verificationStatusFilter,setVerificationStatusFilter]=useState("all");
  const [verificationSort,setVerificationSort]=useState("newest");
  const [verificationFrom,setVerificationFrom]=useState("");
  const [verificationTo,setVerificationTo]=useState("");
  const [newUser,setNewUser]=useState({name:"",username:"",email:"",password:"",phone:"",whatsapp:"",address:"",shop_name:"",sale_target:"",daily_sale_target:""});
  const [userCreateBusy,setUserCreateBusy]=useState(false);
  const [userCreateMessage,setUserCreateMessage]=useState("");
  const [userActionBusy,setUserActionBusy]=useState("");
  const [brandProfit,setBrandProfit]=useState<Record<string,string>>({});
  const [editingUser,setEditingUser]=useState<SaleUser|null>(null);
  const [editUserForm,setEditUserForm]=useState({name:"",shop_name:"",address:"",contact:"",whatsapp:"",sale_target:"",daily_sale_target:""});
  const [editBrandProfit,setEditBrandProfit]=useState<Record<string,string>>({});
  const [editBusy,setEditBusy]=useState(false);
  const [verificationConfig,setVerificationConfig]=useState<{fields:Record<string,any>;documents:Record<string,any>;checklist:Record<string,any>;assignment:Record<string,any>;notifications:Record<string,any>}|null>(null);
  const [verificationConfigBusy,setVerificationConfigBusy]=useState(false);
  const [verificationConfigMessage,setVerificationConfigMessage]=useState("");
  useEffect(()=>{
    if(page!=="Verification Settings"||!supabase)return;
    let alive=true;setVerificationConfigBusy(true);
    supabase.rpc("get_verification_settings").then(({data,error})=>{
      if(!alive)return;
      if(error){setVerificationConfigMessage(error.message);setVerificationConfigBusy(false);return;}
      const d=(data||{}) as Record<string,any>;
      setVerificationConfig({
        fields:d.fields_config||{},documents:d.documents_config||{},checklist:d.checklist_config||{},
        assignment:d.assignment_config||{},notifications:d.notification_config||{}
      });
      setVerificationConfigBusy(false);
    });
    return()=>{alive=false;};
  },[page]);
  const visibleSales=salesRecords.filter(r=>{
    const q=[r.customer_name||"",r.product_name||"",r.order_reference||"",r.customer_contact||""].join(" ").toLowerCase();
    const date=r.sale_date||"";
    return q.includes(search.toLowerCase())&&(!startDate||date>=startDate)&&(!endDate||date<=endDate)&&(selectedUser==="all"||String(r.user_id||"")===selectedUser);
  });
  const saleTotal=visibleSales.filter(r=>!["cancelled","void","rejected"].includes((r.status||"").toLowerCase())).reduce((sum,r)=>sum+Number(r.net_amount??r.total_amount??r.sale_amount??0),0);
  const approvedToday=verifications.filter(v=>(v.created_at||"").slice(0,10)===new Date().toISOString().slice(0,10)).length;
  if (page === "Verification Settings") {
    const fieldNames:[string,string][]=[["customer_name","Customer Name"],["father_name","Father Name"],["contact","Mobile Number"],["whatsapp","WhatsApp Number"],["cnic","CNIC Number"],["address","Address"],["city","City"],["occupation","Occupation"],["monthly_income","Monthly Income"],["business_details","Business / Job Details"],["reference_name","Reference Person Name"],["reference_contact","Reference Contact"],["reference_address","Reference Address"]];
    const documentNames:[string,string][]=[["cnic_front","CNIC Front"],["cnic_back","CNIC Back"],["customer_photo","Customer Photograph"],["salary_slip","Salary Slip"],["business_proof","Business Proof"],["utility_bill","Utility Bill"],["other","Other Supporting Document"]];
    const checklistNames:[string,string][]=[["customer_info","Customer Information Checked"],["cnic_info","CNIC Information Checked"],["contact_verified","Contact Number Verified"],["address_verified","Address Verified"],["employment_checked","Employment / Business Checked"],["income_checked","Monthly Income Checked"],["reference_checked","Reference Person Checked"],["documents_reviewed","Documents Reviewed"]];
    const toggleConfig=(section:"fields"|"documents"|"checklist",key:string,prop:"enabled"|"required",value:boolean)=>setVerificationConfig(v=>v?({...v,[section]:{...v[section],[key]:{...(v[section][key]||{enabled:true,required:false}),[prop]:value}}}):v);
    async function saveVerificationConfig(){
      if(!verificationConfig)return;setVerificationConfigBusy(true);setVerificationConfigMessage("");
      const {error}=await supabase!.rpc("update_verification_settings",{p_fields:verificationConfig.fields,p_documents:verificationConfig.documents,p_checklist:verificationConfig.checklist,p_assignment:verificationConfig.assignment,p_notifications:verificationConfig.notifications});
      setVerificationConfigMessage(error?error.message:"Verification settings saved.");
      setVerificationConfigBusy(false);
    }
    return <><SectionHeader title="Verification Settings" description="Configure customer fields, document requirements and approval checklist. Only administrators can save changes."/>
      {verificationConfigBusy&&!verificationConfig?<p>Loading secure settings…</p>:verificationConfig?<><div className="panel"><h3>Application Information Fields</h3><p className="muted">Disabled fields are hidden from the application; required fields must be completed.</p>{fieldNames.map(([key,label])=><div className="setting-row" key={key}><strong>{label}</strong><div className="setting-controls"><label><input type="checkbox" checked={verificationConfig.fields[key]?.enabled??true} onChange={e=>toggleConfig("fields",key,"enabled",e.target.checked)}/> Enabled</label><label><input type="checkbox" checked={verificationConfig.fields[key]?.required??false} disabled={verificationConfig.fields[key]?.enabled===false} onChange={e=>toggleConfig("fields",key,"required",e.target.checked)}/> Required</label></div></div>)}</div>
      <div className="panel"><h3>Document Requirements</h3>{documentNames.map(([key,label])=><div className="setting-row" key={key}><strong>{label}</strong><div className="setting-controls"><label><input type="checkbox" checked={verificationConfig.documents[key]?.enabled??true} onChange={e=>toggleConfig("documents",key,"enabled",e.target.checked)}/> Enabled</label><label><input type="checkbox" checked={verificationConfig.documents[key]?.required??(key==="cnic_front"||key==="cnic_back")} disabled={verificationConfig.documents[key]?.enabled===false} onChange={e=>toggleConfig("documents",key,"required",e.target.checked)}/> Required</label></div></div>)}</div>
      <div className="panel"><h3>Verification Checklist</h3><p className="muted">Required checks should be completed before approval.</p>{checklistNames.map(([key,label])=><div className="setting-row" key={key}><strong>{label}</strong><div className="setting-controls"><label><input type="checkbox" checked={verificationConfig.checklist[key]?.enabled??true} onChange={e=>toggleConfig("checklist",key,"enabled",e.target.checked)}/> Enabled</label><label><input type="checkbox" checked={verificationConfig.checklist[key]?.required??true} disabled={verificationConfig.checklist[key]?.enabled===false} onChange={e=>toggleConfig("checklist",key,"required",e.target.checked)}/> Required</label></div></div>)}</div>
      <div className="panel"><h3>Workflow Statuses</h3><p className="muted">System statuses are fixed: Pending, Under Review, Approved – Awaiting Invoice, Rejected. Invoice creation remains in the POS workflow.</p></div>
      <button className="primary-button" onClick={()=>void saveVerificationConfig()} disabled={verificationConfigBusy}>{verificationConfigBusy?"Saving…":"Save Verification Settings"}</button></>:<div className="notice compact">{verificationConfigMessage||"Administrator access is required to view these settings."}</div>}
      {verificationConfigMessage&&<div className="notice compact">{verificationConfigMessage}</div>}</>;
  }
  async function loadReviewDetail(v:Verification){
    setSelectedVerification(v);setReviewMessage("");setReviewAssignee(v.assigned_to||"");setReviewBusy(true);
    const {data,error}=await supabase!.rpc("get_verification_review_detail",{p_verification_id:v.id});
    if(error){setReviewMessage(error.message);setReviewChecklist({});setReviewHistory([]);setReviewNotes([]);}
    else{const d=(data||{}) as any;const checks=(d.checklist||[]) as any[];setReviewChecklist(Object.fromEntries(checks.map(x=>[x.item_key,!!x.is_checked])));setReviewHistory(d.history||[]);setReviewNotes(d.notes||[]);}
    setReviewBusy(false);
  }
  async function reviewAction(action:string,note?:string,assignee?:string){
    if(!selectedVerification)return;setReviewBusy(true);setReviewMessage("");
    const {error}=await supabase!.rpc("manage_verification",{p_verification_id:selectedVerification.id,p_action:action,p_note:note||null,p_assignee:assignee||null,p_checklist:reviewChecklist});
    if(error)setReviewMessage(error.message);
    else{
      setReviewMessage(action==="approve"?"Application approved.":action==="reject"?"Application rejected.":action==="assign"?"Application assigned.":action==="start"?"Verification moved to review.":action==="note"?"Note added.":"Checklist saved.");
      if(action==="note")setReviewNote("");
      const {data}=await supabase!.rpc("get_verification_review_detail",{p_verification_id:selectedVerification.id});
      if(data){const d=data as any;setReviewHistory(d.history||[]);setReviewNotes(d.notes||[]);setReviewChecklist(Object.fromEntries((d.checklist||[]).map((x:any)=>[x.item_key,!!x.is_checked])));}
      if(action==="approve"||action==="reject"||action==="start"){await onRefreshVerifications();const {data:refreshed}=await supabase!.from("verifications").select("id,customer_name,name,father_name,contact,phone,whatsapp,cnic,address,product_name,product,variant,plan,months,price,advance_amount,advance_received,advance_received_at,approved_at,approved_by,invoice_no,invoice_date,delivery_status,created_at,assigned_to,rejection_reason").eq("id",selectedVerification.id).maybeSingle();if(refreshed)setSelectedVerification(refreshed as Verification);}
    }
    setReviewBusy(false);
  }
  const reviewItems:[string,string][]=[["customer_info","Customer information checked"],["cnic_info","CNIC information checked"],["contact_verified","Contact number verified"],["address_verified","Address verified"],["employment_checked","Employment / business checked"],["income_checked","Income checked"],["reference_checked","Reference checked"],["documents_reviewed","Documents reviewed"]];
  const reviewable=allVerifications.filter(v=>{
    const hay=[v.customer_name||v.name||"",v.product_name||v.product||"",v.cnic||"",v.invoice_no||"",v.contact||v.phone||"",v.assigned_to||"",String(v.id)].join(" ").toLowerCase();
    const status=(v.status||"pending").toLowerCase();
    const stage=v.delivery_status?.toLowerCase()==="delivered"?"delivered":v.invoice_no?"invoice_created":status==="approved"?"awaiting_invoice":status;
    const date=(v.created_at||"").slice(0,10);
    const matchesStatus=verificationStatusFilter==="all"||(verificationStatusFilter==="approved"&&status==="approved")||(verificationStatusFilter==="awaiting_invoice"&&stage==="awaiting_invoice")||(verificationStatusFilter==="invoice_created"&&stage==="invoice_created")||(verificationStatusFilter==="delivered"&&stage==="delivered")||(verificationStatusFilter==="pending"&&["pending","submitted"].includes(status))||(verificationStatusFilter==="under_review"&&["under_review","under review"].includes(status))||(verificationStatusFilter==="rejected"&&status==="rejected");
    return hay.toLowerCase().includes(search.toLowerCase())&&matchesStatus&&(!verificationFrom||date>=verificationFrom)&&(!verificationTo||date<=verificationTo);
  }).sort((a,b)=>verificationSort==="oldest"?String(a.created_at||"").localeCompare(String(b.created_at||"")):String(b.created_at||"").localeCompare(String(a.created_at||"")));
  const approvedCount=allVerifications.filter(v=>(v.status||"").toLowerCase()==="approved").length;
  const awaitingInvoiceCount=allVerifications.filter(v=>(v.status||"").toLowerCase()==="approved"&&!v.invoice_no).length;
  const invoiceCreatedCount=allVerifications.filter(v=>!!v.invoice_no&&v.delivery_status?.toLowerCase()!=="delivered").length;
  const deliveredCount=allVerifications.filter(v=>v.delivery_status?.toLowerCase()==="delivered").length;
  if (page === "Verifications") return <><SectionHeader title={canReviewVerifications?"Verification Applications":"My Verification Applications"} description={canReviewVerifications?"Review pending applications, assign them to an active account, complete checklist, approve or reject. Approved applications awaiting invoice are listed separately.":"Your own submitted verification applications and their current status."}/><div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search customer or product"/></div>{canReviewVerifications?<><span className="count-pill">{reviewable.filter(v=>["pending","submitted","under_review","under review"].includes((v.status||"").toLowerCase())).length} pending / review</span><span className="count-pill">{verifications.length} approved awaiting invoice</span><label className="field-label">Status<select className="form-select" value={verificationStatusFilter} onChange={e=>setVerificationStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="pending">Pending</option><option value="under_review">Under Review</option><option value="approved">All Approved</option><option value="awaiting_invoice">Awaiting Invoice</option><option value="invoice_created">Invoice Created</option><option value="delivered">Delivered</option><option value="rejected">Rejected</option></select></label><label className="field-label">From<input className="form-input" type="date" value={verificationFrom} onChange={e=>setVerificationFrom(e.target.value)}/></label><label className="field-label">To<input className="form-input" type="date" value={verificationTo} onChange={e=>setVerificationTo(e.target.value)}/></label><label className="field-label">Sort<select className="form-select" value={verificationSort} onChange={e=>setVerificationSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label></>:<span className="count-pill">{allVerifications.length} applications</span>}</div>{canReviewVerifications&&<div className="stat-grid"><StatCard label="Total Approved" value={String(approvedCount)} caption="Approved applications" icon={ShieldCheck}/><StatCard label="Awaiting Invoice" value={String(awaitingInvoiceCount)} caption="Ready for POS invoice" icon={ClipboardList}/><StatCard label="Invoice Created" value={String(invoiceCreatedCount)} caption="Awaiting delivery" icon={CreditCard}/><StatCard label="Delivered" value={String(deliveredCount)} caption="Delivery completed" icon={CheckCircle2}/></div>}<div className="data-table"><div className="table-head"><span>Customer</span><span>Product</span><span>Status</span><span>{canReviewVerifications?"Action":"Invoice"}</span></div>{(canReviewVerifications?reviewable:allVerifications.filter(v=>(v.customer_name||v.name||"").toLowerCase().includes(search.toLowerCase())||(v.product_name||"").toLowerCase().includes(search.toLowerCase()))).map(v=><div className="table-row" key={v.id}><strong>{v.customer_name||v.name||"—"}<small>{canReviewVerifications?(v.contact||v.phone||"—"):""}</small></strong><span>{v.product_name||"—"}</span><span><em className={v.status?.toLowerCase()==="approved"?"status good":"status"}>{v.invoice_no?(v.delivery_status?.toLowerCase()==="delivered"?"Delivered":"Invoice Created"):(v.status||"Pending")}</em></span><span>{canReviewVerifications?<><button className="small-button" onClick={()=>void loadReviewDetail(v)}>View / Review</button>{v.invoice_no&&<small>{v.invoice_no}</small>}</>:v.invoice_no||"Awaiting invoice"}</span></div>)}{!(canReviewVerifications?reviewable.length:allVerifications.length)&&<EmptyState text="No verification applications match the search."/>}</div>{canReviewVerifications&&selectedVerification&&<div className="panel review-panel"><div className="toolbar"><SectionHeader title={"Review Application #"+selectedVerification.id} description={selectedVerification.customer_name||selectedVerification.name||"Customer details"}/><button className="small-button" onClick={()=>setSelectedVerification(null)}>Close</button></div><div className="review-details"><p><b>Father:</b> {selectedVerification.father_name||"—"}</p><p><b>Contact:</b> {selectedVerification.contact||selectedVerification.phone||"—"}</p><p><b>WhatsApp:</b> {selectedVerification.whatsapp||"—"}</p><p><b>CNIC:</b> {selectedVerification.cnic||"—"}</p><p><b>Address:</b> {selectedVerification.address||"—"}</p><p><b>Product:</b> {selectedVerification.product_name||selectedVerification.product||"—"} · {selectedVerification.variant||"—"}</p><p><b>Plan:</b> {selectedVerification.plan||"—"} · {selectedVerification.months||"—"} months</p><p><b>Price:</b> {money(selectedVerification.price)}</p><p><b>Current status:</b> {selectedVerification.status||"Pending"}</p><p><b>Approved date:</b> {selectedVerification.approved_at?new Date(selectedVerification.approved_at).toLocaleString("en-PK"):"—"}</p><p><b>Invoice:</b> {selectedVerification.invoice_no||"Awaiting Invoice"} {selectedVerification.invoice_date?"· "+selectedVerification.invoice_date:""}</p><p><b>Delivery:</b> {selectedVerification.delivery_status||"Awaiting Delivery"}</p></div>{(()=>{const invoice=posInvoices.find(i=>i.verification_id===selectedVerification.id);const tx=invoice?posPayments.filter(p=>p.invoice_id===invoice.id&&p.status==="confirmed"):[];const received=tx.reduce((sum,p)=>sum+Number(p.amount||0),0);return <div className="panel"><h3>Invoice & Advance Tracking</h3><div className="review-details"><p><b>Required Advance:</b> {money(selectedVerification.advance_amount)}</p><p><b>Received Advance:</b> {money(received)}</p><p><b>Remaining Invoice Balance:</b> {money(invoice?.balance_amount??0)}</p><p><b>Payment Status:</b> {invoice?.payment_status||"Not invoiced"}</p></div>{tx.length>0&&<div className="review-history"><h4>Verified Payment Transactions</h4>{tx.map(p=><div className="history-row" key={p.id}><strong>{money(p.amount)} · {p.payment_method}</strong><span>{p.payment_reference||"No reference"}</span><small>{p.payment_date?new Date(p.payment_date).toLocaleString("en-PK"):""}</small></div>)}</div>}</div>})()}{canAssignVerifications&&<div className="form-grid"><label className="field-label">Assign to active account<select className="form-select" value={reviewAssignee} onChange={e=>setReviewAssignee(e.target.value)}><option value="">Select account</option>{accounts.filter(a=>a.status==="active").map(a=><option key={a.user_id} value={a.user_id}>{a.display_name} · {a.role_key}</option>)}</select></label><button className="secondary-button" disabled={reviewBusy||!reviewAssignee} onClick={()=>void reviewAction("assign",undefined,reviewAssignee)}>Save Assignment</button></div>}<div className="review-checklist"><h3>Verification Checklist</h3>{reviewItems.map(([key,label])=><label className="check-row" key={key}><input type="checkbox" checked={!!reviewChecklist[key]} onChange={e=>setReviewChecklist(v=>({...v,[key]:e.target.checked}))}/>{label}</label>)}<button className="secondary-button" disabled={reviewBusy} onClick={()=>void reviewAction("checklist")}>Save Checklist</button></div><div className="form-grid"><label className="field-label">Internal note<textarea className="form-input" rows={3} value={reviewNote} onChange={e=>setReviewNote(e.target.value)} placeholder="Add verification note or rejection reason"/></label><div className="toolbar">{canStartVerifications&&<button className="secondary-button" disabled={reviewBusy} onClick={()=>void reviewAction("start")}>Start Review</button>}{canReviewVerifications&&<button className="primary-button" disabled={reviewBusy||!reviewNote.trim()} onClick={()=>void reviewAction("note",reviewNote)}>Add Note</button>}{canApproveVerifications&&<button className="primary-button" disabled={reviewBusy} onClick={()=>void reviewAction("approve")}>Approve</button>}{canRejectVerifications&&<button className="danger-button" disabled={reviewBusy||!reviewNote.trim()} onClick={()=>void reviewAction("reject",reviewNote)}>Reject</button>}</div></div>{reviewMessage&&<div className="notice compact">{reviewMessage}</div>}<div className="review-history"><h3>Application History</h3>{reviewBusy?<p>Loading history…</p>:reviewHistory.map((h,i)=><div className="history-row" key={i}><strong>{String(h.action).replaceAll("_"," ")}</strong><span>{h.note||"—"}<small>{h.performed_by_name||"Authorized staff"}</small></span><small>{h.created_at?new Date(h.created_at).toLocaleString("en-PK"):""}</small></div>)}{!reviewHistory.length&&!reviewBusy&&<p className="muted">No history entries recorded yet.</p>}<h3>Internal Notes</h3>{reviewNotes.map((n,i)=><div className="history-row" key={i}><span>{n.note}<small>{n.added_by_name||"Authorized staff"}</small></span><small>{n.created_at?new Date(n.created_at).toLocaleString("en-PK"):""}</small></div>)}</div></div>}</>;
  async function changeSaleUserStatus(u:SaleUser){
    if(!u.auth_user_id||!canManageUsers)return;
    const active=!(u.active===false||u.status?.toLowerCase()==="inactive");
    const action=active?"deactivate":"activate";
    if(!window.confirm(active?"Is user account ko deactivate karna hai? Purane sales aur customer records delete nahi honge.":"Is user account ko dobara activate karna hai?"))return;
    setUserActionBusy(u.auth_user_id);setUserCreateMessage("");
    const {data,error}=await supabase!.functions.invoke("manage-sale-users",{body:{user_id:u.id,action}});
    if(error||data?.error)setUserCreateMessage(data?.error||error?.message||"Account status could not be updated.");
    else{setUserCreateMessage(active?"Account deactivated. Historical records محفوظ hain.":"Account activated.");await onRefreshUsers();}
    setUserActionBusy("");
  }
  async function openEditSaleUser(u:SaleUser){
    setEditingUser(u);
    setEditUserForm({name:u.name||"",shop_name:u.shop_name||"",address:u.address||"",contact:u.contact||"",whatsapp:u.whatsapp||"",sale_target:String(u.sale_target??0),daily_sale_target:String(u.daily_sale_target??0)});
    setEditBrandProfit({});
    const {data,error}=await supabase!.from("user_brand_profit").select("brand_id,percent").eq("user_id",u.id);
    if(error){setUserCreateMessage(error.message);return;}
    setEditBrandProfit(Object.fromEntries((data||[]).map((r:any)=>[String(r.brand_id),String(r.percent)])));
  }
  async function saveSaleUserEdit(e:FormEvent){
    e.preventDefault();if(!editingUser)return;setEditBusy(true);setUserCreateMessage("");
    const {error}=await supabase!.rpc("update_sale_user_profile",{p_user_id:editingUser.id,p_profile:{...editUserForm,sale_target:Number(editUserForm.sale_target||0),daily_sale_target:Number(editUserForm.daily_sale_target||0)},p_brand_profit:Object.entries(editBrandProfit).filter(([,p])=>p!=="").map(([brand_id,percent])=>({brand_id:Number(brand_id),percent:Number(percent)}))});
    if(error)setUserCreateMessage(error.message);
    else{setUserCreateMessage("Sale user profile and brand profit settings updated.");setEditingUser(null);await onRefreshUsers();}
    setEditBusy(false);
  }
  async function createSaleUser(e:FormEvent){
    e.preventDefault();setUserCreateBusy(true);setUserCreateMessage("");
    const {data,error}=await supabase!.functions.invoke("manage-sale-users",{body:{action:"create",...newUser,sale_target:Number(newUser.sale_target||0),daily_sale_target:Number(newUser.daily_sale_target||0),brand_profit:Object.entries(brandProfit).filter(([,percent])=>percent!=="").map(([brand_id,percent])=>({brand_id:Number(brand_id),percent:Number(percent)}))}});
    if(error||data?.error){setUserCreateMessage(data?.error||error?.message||"Account could not be created.");}
    else{setUserCreateMessage("Sale account created. Share the login email and password with the user securely.");setNewUser({name:"",username:"",email:"",password:newUser.password,phone:"",whatsapp:"",address:"",shop_name:"",sale_target:"",daily_sale_target:""});setBrandProfit({});await onRefreshUsers();}
    setUserCreateBusy(false);
  }
  if (page === "Users") return <><SectionHeader title="Sale Users" description="Create secure login accounts and manage existing Sale profiles. Passwords are never stored in the legacy users table."/>{canCreateUsers&&<form className="panel form-grid" onSubmit={createSaleUser}><h3>Create Sale User</h3><div className="form-grid two-col"><label className="field-label">Full name<input className="form-input" required value={newUser.name} onChange={e=>setNewUser(v=>({...v,name:e.target.value}))}/></label><label className="field-label">Username<input className="form-input" required autoComplete="off" value={newUser.username} onChange={e=>setNewUser(v=>({...v,username:e.target.value}))}/></label><label className="field-label">Login email<input className="form-input" type="email" required value={newUser.email} onChange={e=>setNewUser(v=>({...v,email:e.target.value}))}/></label><label className="field-label">Temporary password<input className="form-input" type="password" required minLength={10} autoComplete="new-password" value={newUser.password} onChange={e=>setNewUser(v=>({...v,password:e.target.value}))}/></label><label className="field-label">Contact number<input className="form-input" value={newUser.phone} onChange={e=>setNewUser(v=>({...v,phone:e.target.value}))}/></label><label className="field-label">WhatsApp<input className="form-input" value={newUser.whatsapp} onChange={e=>setNewUser(v=>({...v,whatsapp:e.target.value}))}/></label><label className="field-label">Shop name<input className="form-input" value={newUser.shop_name} onChange={e=>setNewUser(v=>({...v,shop_name:e.target.value}))}/></label><label className="field-label">Monthly sale target (PKR)<input className="form-input" type="number" min="0" required value={newUser.sale_target} onChange={e=>setNewUser(v=>({...v,sale_target:e.target.value}))}/></label><label className="field-label">Daily sale target (PKR)<input className="form-input" type="number" min="0" value={newUser.daily_sale_target} onChange={e=>setNewUser(v=>({...v,daily_sale_target:e.target.value}))}/></label><label className="field-label full-field">Address<input className="form-input" value={newUser.address} onChange={e=>setNewUser(v=>({...v,address:e.target.value}))}/></label></div><div className="brand-profit-editor"><h4>Brand-wise Profit Percentage</h4><p className="muted">Set a percentage for each brand. Leave blank if no profit rule is assigned.</p><div className="brand-profit-grid">{brands.map(b=><label className="field-label" key={b.id}>{b.brand||"Brand"} (%)<input className="form-input" type="number" min="0" max="100" step="0.01" value={brandProfit[String(b.id)]||""} onChange={e=>setBrandProfit(v=>({...v,[String(b.id)]:e.target.value}))}/></label>)}</div></div><p className="muted">New account role: Sales User. Login uses email + password. The temporary password is sent only to Supabase Auth and is not saved in the legacy database. After creation, the password remains in the field for secure handoff; clear it after sharing.</p><button className="primary-button" disabled={userCreateBusy}>{userCreateBusy?"Creating account…":"Create Sale User"}</button>{userCreateMessage&&<div className="notice compact">{userCreateMessage}</div>}</form>}{editingUser&&<form className="panel form-grid" onSubmit={saveSaleUserEdit}><div className="toolbar"><SectionHeader title={"Edit Sale User: "+(editingUser.name||"")} description="Update profile, targets and future brand-wise profit rules. Login email and password are managed separately."/><button type="button" className="small-button" onClick={()=>setEditingUser(null)}>Close</button></div><div className="form-grid two-col"><label className="field-label">Full name<input className="form-input" required value={editUserForm.name} onChange={e=>setEditUserForm(v=>({...v,name:e.target.value}))}/></label><label className="field-label">Shop name<input className="form-input" value={editUserForm.shop_name} onChange={e=>setEditUserForm(v=>({...v,shop_name:e.target.value}))}/></label><label className="field-label">Contact<input className="form-input" value={editUserForm.contact} onChange={e=>setEditUserForm(v=>({...v,contact:e.target.value}))}/></label><label className="field-label">WhatsApp<input className="form-input" value={editUserForm.whatsapp} onChange={e=>setEditUserForm(v=>({...v,whatsapp:e.target.value}))}/></label><label className="field-label">Monthly target (PKR)<input className="form-input" type="number" min="0" required value={editUserForm.sale_target} onChange={e=>setEditUserForm(v=>({...v,sale_target:e.target.value}))}/></label><label className="field-label">Daily target (PKR)<input className="form-input" type="number" min="0" value={editUserForm.daily_sale_target} onChange={e=>setEditUserForm(v=>({...v,daily_sale_target:e.target.value}))}/></label><label className="field-label full-field">Address<input className="form-input" value={editUserForm.address} onChange={e=>setEditUserForm(v=>({...v,address:e.target.value}))}/></label></div><div className="brand-profit-editor"><h4>Brand-wise Profit (%)</h4><div className="brand-profit-grid">{brands.map(b=><label className="field-label" key={b.id}>{b.brand||"Brand"}<input className="form-input" type="number" min="0" max="100" step="0.01" value={editBrandProfit[String(b.id)]||""} onChange={e=>setEditBrandProfit(v=>({...v,[String(b.id)]:e.target.value}))}/></label>)}</div></div><button className="primary-button" disabled={editBusy}>{editBusy?"Saving…":"Save User Changes"}</button></form>}{userCreateMessage&&<div className="notice compact">{userCreateMessage}</div>}<div className="toolbar"><span className="count-pill">{saleUsers.length} profiles</span></div><div className="data-table"><div className="table-head"><span>User / Business</span><span>Contact</span><span>Target</span><span>Account / Action</span></div>{saleUsers.map(u=>{const inactive=u.active===false||u.status?.toLowerCase()==="inactive";return <div className="table-row" key={u.id}><strong>{u.name||"Unnamed user"}<small>{u.shop_name||u.login_username||"—"}</small></strong><span>{u.whatsapp||u.contact||"—"}<small>{u.address||""}</small></span><span>{money(u.sale_target)}<small>Daily: {money(u.daily_sale_target)}</small></span><span>{inactive?"Inactive":"Active"}{canManageUsers&&<button className="small-button" onClick={()=>void openEditSaleUser(u)}>Edit</button>}{canManageUsers&&u.auth_user_id&&<button className="small-button" disabled={userActionBusy===u.auth_user_id} onClick={()=>void changeSaleUserStatus(u)}>{userActionBusy===u.auth_user_id?"Saving…":inactive?"Activate":"Deactivate"}</button>}</span></div>;})}{!saleUsers.length&&<EmptyState text="No Sale profiles are available yet."/>}</div></>;
  async function createSaleInvoice(e:FormEvent){
    e.preventDefault();setSaleInvoiceMessage("");
    if(!saleInvoiceCustomer.trim()||!saleInvoiceProduct.trim()||Number(saleInvoiceTotal)<=0){setSaleInvoiceMessage("Customer, product and a valid total amount are required.");return;}
    setSaleInvoiceBusy(true);
    const invoiceNo="SALE-"+new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14);
    const {data,error}=await supabase!.rpc("sale_create_invoice",{p_invoice:{invoice_no:invoiceNo,customer_name:saleInvoiceCustomer.trim(),customer_contact:saleInvoiceContact.trim(),product_name:saleInvoiceProduct.trim(),verification_id:saleInvoiceVerification||null,total_amount:Number(saleInvoiceTotal),discount:Number(saleInvoiceDiscount||0),sale_date:new Date().toISOString().slice(0,10),imei_numbers:saleInvoiceImei.trim(),notes:saleInvoiceNotes.trim(),payment_type:saleInvoicePayment,payment_method:saleInvoicePayment}});
    if(error)setSaleInvoiceMessage(error.message);
    else{setSaleInvoiceMessage("Sale invoice "+invoiceNo+" created successfully (record #"+data+").");setSaleInvoiceCustomer("");setSaleInvoiceContact("");setSaleInvoiceProduct("");setSaleInvoiceVerification("");setSaleInvoiceTotal("");setSaleInvoiceDiscount("0");setSaleInvoiceImei("");setSaleInvoiceNotes("");await onRefreshSales();await onRefreshVerifications();}
    setSaleInvoiceBusy(false);
  }
  if (page === "Sales Records") return <><SectionHeader title="Sales Records" description="Independent Sale Department invoices and records. POS invoices remain separate."/><div className="panel form-grid"><SectionHeader title="Create Sale Invoice" description="Choose an approved verification or create a walk-in Sale invoice. This does not use POS stock or POS invoices."/><form className="form-grid" onSubmit={createSaleInvoice}><label className="field-label">Approved verification (optional)<select className="form-select" value={saleInvoiceVerification} onChange={e=>{setSaleInvoiceVerification(e.target.value);const v=verifications.find(x=>String(x.id)===e.target.value);if(v){setSaleInvoiceCustomer(v.customer_name||v.name||"");setSaleInvoiceContact(v.contact||v.phone||"");setSaleInvoiceProduct(v.product_name||"");}}}><option value="">Walk-in / no verification</option>{verifications.map(v=><option key={v.id} value={v.id}>{v.customer_name||v.name||"Customer #"+v.id} · {v.product_name||"Product"}</option>)}</select></label><div className="form-grid two-col"><label className="field-label">Customer name<input className="form-input" required value={saleInvoiceCustomer} onChange={e=>setSaleInvoiceCustomer(e.target.value)}/></label><label className="field-label">Contact<input className="form-input" value={saleInvoiceContact} onChange={e=>setSaleInvoiceContact(e.target.value)}/></label><label className="field-label">Product / Model<input className="form-input" required value={saleInvoiceProduct} onChange={e=>setSaleInvoiceProduct(e.target.value)}/></label><label className="field-label">IMEI / Serial<input className="form-input" value={saleInvoiceImei} onChange={e=>setSaleInvoiceImei(e.target.value)}/></label><label className="field-label">Total amount (PKR)<input className="form-input" type="number" min="1" required value={saleInvoiceTotal} onChange={e=>setSaleInvoiceTotal(e.target.value)}/></label><label className="field-label">Discount (PKR)<input className="form-input" type="number" min="0" value={saleInvoiceDiscount} onChange={e=>setSaleInvoiceDiscount(e.target.value)}/></label><label className="field-label">Payment type / method<select className="form-select" value={saleInvoicePayment} onChange={e=>setSaleInvoicePayment(e.target.value)}><option>Cash</option><option>Bank</option><option>Installment</option><option>Other</option></select></label><label className="field-label">Notes<input className="form-input" value={saleInvoiceNotes} onChange={e=>setSaleInvoiceNotes(e.target.value)}/></label></div><div className="form-summary"><span>Net Sale Amount</span><strong>{money(Math.max(0,Number(saleInvoiceTotal||0)-Number(saleInvoiceDiscount||0)))}</strong></div>{saleInvoiceMessage&&<div className="notice compact">{saleInvoiceMessage}</div>}<button className="primary-button" disabled={saleInvoiceBusy||!canCreateSales}>{saleInvoiceBusy?"Creating…":"Create Sale Invoice"}</button></form></div><div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search customer, product, contact or reference"/></div><label className="field-label">From<input className="form-input" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label className="field-label">To<input className="form-input" type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label><span className="count-pill">{visibleSales.length} records · {money(saleTotal)}</span></div><div className="data-table"><div className="table-head"><span>Customer</span><span>Product / Reference</span><span>Net amount</span><span>Date / Status</span></div>{visibleSales.map(r=><div className="table-row" key={r.id}><strong>{r.customer_name||"—"}<small>{r.customer_contact||"—"}</small></strong><span>{r.product_name||"—"}<small>{r.order_reference||"Record #"+r.id}</small></span><strong>{money(r.net_amount??r.total_amount??r.sale_amount)}</strong><span>{r.sale_date||"—"} · {r.status||"—"}<button className="small-button" onClick={()=>setSelectedSaleRecord(r)}>View / Print</button></span></div>)}{!visibleSales.length&&<EmptyState text="No Sale records match the selected filters, or access is restricted."/>}</div>{selectedSaleRecord&&<div className="panel invoice-print-area"><div className="toolbar"><SectionHeader title="Sale Invoice" description={selectedSaleRecord.order_reference||"Sale record #"+selectedSaleRecord.id}/><div className="toolbar"><button className="secondary-button" onClick={()=>window.print()}>Print Invoice</button><button className="small-button" onClick={()=>setSelectedSaleRecord(null)}>Close</button></div></div><div className="invoice-heading"><strong>Adeel Mobile</strong><span>{selectedSaleRecord.order_reference||"SALE-"+selectedSaleRecord.id}</span></div><div className="review-details"><p><b>Customer:</b> {selectedSaleRecord.customer_name||"—"}</p><p><b>Contact:</b> {selectedSaleRecord.customer_contact||"—"}</p><p><b>Product:</b> {selectedSaleRecord.product_name||"—"}</p><p><b>IMEI:</b> {selectedSaleRecord.imei_numbers||"—"}</p><p><b>Date:</b> {selectedSaleRecord.sale_date||"—"}</p><p><b>Payment:</b> {selectedSaleRecord.payment_type||selectedSaleRecord.payment_method||"—"}</p></div><div className="invoice-totals"><p>Total: <strong>{money(selectedSaleRecord.total_amount??selectedSaleRecord.sale_amount)}</strong></p><p>Discount: <strong>{money(selectedSaleRecord.discount)}</strong></p><p>Net Amount: <strong>{money(selectedSaleRecord.net_amount??selectedSaleRecord.sale_amount)}</strong></p></div>{selectedSaleRecord.notes&&<p>Notes: {selectedSaleRecord.notes}</p>}</div>}</>;
  if (page === "Performance") return <><SectionHeader title="Sale Performance" description="Figures are calculated from Sale records visible to this account; cancelled records are excluded."/><div className="toolbar"><label className="field-label">User<select className="form-select" value={selectedUser} onChange={e=>setSelectedUser(e.target.value)}><option value="all">All permitted records</option>{saleUsers.map(u=><option key={u.id} value={String(u.id)}>{u.name||"User #"+u.id}</option>)}</select></label><label className="field-label">From<input className="form-input" type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></label><label className="field-label">To<input className="form-input" type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label></div><div className="stat-grid"><StatCard label="Net Sales" value={money(saleTotal)} caption="Selected date range" icon={Wallet}/><StatCard label="Sales Count" value={String(visibleSales.filter(r=>!["cancelled","void","rejected"].includes((r.status||"").toLowerCase())).length)} caption="Active records" icon={ClipboardList}/><StatCard label="Customers" value={String(new Set(visibleSales.map(r=>r.customer_id||r.customer_contact||r.customer_name).filter(Boolean)).size)} caption="Unique customer references" icon={Users}/><StatCard label="Approved Today" value={String(approvedToday)} caption="Verification applications" icon={ShieldCheck}/></div><div className="data-table"><div className="table-head"><span>User</span><span>Sales</span><span>Target</span><span>Achievement</span></div>{saleUsers.filter(u=>selectedUser==="all"||String(u.id)===selectedUser).map(u=>{const total=visibleSales.filter(r=>r.user_id===u.id&&!["cancelled","void","rejected"].includes((r.status||"").toLowerCase())).reduce((sum,r)=>sum+Number(r.net_amount??r.total_amount??r.sale_amount??0),0);const target=Number(u.sale_target||0);return <div className="table-row" key={u.id}><strong>{u.name||"User #"+u.id}</strong><span>{money(total)}</span><span>{money(target)}</span><span>{target>0?Math.round(total/target*100)+"%":"Target not set"}</span></div>;})}{!saleUsers.length&&<EmptyState text="User targets are unavailable in the visible profile records."/>}</div></>;
  return <><div className="stat-grid"><StatCard label="Brands" value={String(brands.length)} caption="Existing brand catalogue" icon={ShoppingBag}/><StatCard label="Approved awaiting invoice" value={String(verifications.length)} caption="Eligible verification records" icon={ShieldCheck}/><StatCard label="Net Sale Records" value={money(saleTotal)} caption="Visible existing Sale records" icon={Wallet}/></div><div className="content-grid"><div className="panel"><SectionHeader title="Sale Department" description="Sale users, verification approvals and sales performance."/><div className="quick-links"><QuickLink icon={Users} title="Users" text="Existing user profiles and targets" onClick={()=>onNavigate("Users")}/><QuickLink icon={ShieldCheck} title="Verifications" text="Approved applications awaiting invoice" onClick={()=>onNavigate("Verifications")}/><QuickLink icon={ClipboardList} title="Sales Records" text="Search and filter Sale transactions" onClick={()=>onNavigate("Sales Records")}/><QuickLink icon={BarChart3} title="Performance" text="Sales totals and target achievement" onClick={()=>onNavigate("Performance")}/></div></div><div className="panel"><SectionHeader title="Brand catalogue" description="Brands already present in your database."/><div className="brand-list">{brands.slice(0,8).map(b=><div className="brand-row" key={b.id}><span className="brand-dot">{(b.brand||"?").slice(0,1)}</span><strong>{b.brand||"Unnamed brand"}</strong><small>{b.is_active===false?"Inactive":"Active"}</small></div>)}</div></div></div></>;
}

function PosContent({page,products,verifications,purchases,suppliers,returns,invoices,stock,payments,customerReturns,search,setSearch,onNavigate,onRefresh}:{page:string;products:Product[];verifications:Verification[];purchases:Purchase[];suppliers:Supplier[];returns:ReturnRecord[];invoices:PosInvoice[];stock:PosStockItem[];payments:PosPayment[];customerReturns:PosReturn[];search:string;setSearch:(v:string)=>void;onNavigate:(v:string)=>void;onRefresh:()=>Promise<void>}) {
  const [customerName,setCustomerName]=useState("");
  const [customerPhone,setCustomerPhone]=useState("");
  const [verificationId,setVerificationId]=useState("");
  const [stockItemId,setStockItemId]=useState("");
  const [quantity,setQuantity]=useState("1");
  const [paymentAmount,setPaymentAmount]=useState("");
  const [paymentMethod,setPaymentMethod]=useState("cash");
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [stockName,setStockName]=useState("");
  const [stockImei,setStockImei]=useState("");
  const [stockQty,setStockQty]=useState("1");
  const [stockCost,setStockCost]=useState("");
  const [stockPrice,setStockPrice]=useState("");
  const [stockProductId,setStockProductId]=useState("");
  const [stockSupplierId,setStockSupplierId]=useState("");
  const [stockBusy,setStockBusy]=useState(false);
  const [selectedInvoiceId,setSelectedInvoiceId]=useState("");
  const [invoiceItems,setInvoiceItems]=useState<PosInvoiceItem[]>([]);
  const [detailBusy,setDetailBusy]=useState(false);
  const [collectAmount,setCollectAmount]=useState("");
  const [collectMethod,setCollectMethod]=useState("cash");
  const [collectReference,setCollectReference]=useState("");
  const [returnItemId,setReturnItemId]=useState("");
  const [returnQty,setReturnQty]=useState("1");
  const [returnReason,setReturnReason]=useState("");
  const [refundAmount,setRefundAmount]=useState("0");
  const [actionBusy,setActionBusy]=useState(false);
  const selectedStock=stock.find(s=>s.id===stockItemId);
  const total=selectedStock ? Number(selectedStock.selling_price||0)*Number(quantity||0):0;
  async function submitInvoice(e:FormEvent) {
    e.preventDefault();setMessage("");
    if(!supabase || !selectedStock || !customerName.trim() || Number(quantity)<=0 || Number(quantity)>Number(selectedStock.quantity)) {setMessage("Customer, available stock and valid quantity are required.");return;}
    setSaving(true);
    const verification=verifications.find(v=>String(v.id)===verificationId);
    const invoiceNo="POS-"+new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14);
    const {data,error}=await supabase.rpc("pos_create_invoice",{p_invoice:{invoice_no:invoiceNo,customer_name:customerName.trim(),customer_phone:customerPhone.trim(),verification_id:verificationId||null},p_items:[{stock_item_id:selectedStock.id,product_id:selectedStock.product_id||null,variant_id:selectedStock.variant_id||null,item_name:selectedStock.item_name,variant_name:selectedStock.variant_name||null,imei_number:selectedStock.imei_1||null,quantity:Number(quantity),unit_price:Number(selectedStock.selling_price),unit_cost:Number(selectedStock.purchase_cost),discount_amount:0}],p_payment:Number(paymentAmount)>0?{amount:Number(paymentAmount),payment_method:paymentMethod}:null});
    if(error){setMessage(error.message);setSaving(false);return;}
    setMessage("Invoice "+invoiceNo+" successfully created.");
    setCustomerName("");setCustomerPhone("");setVerificationId("");setStockItemId("");setQuantity("1");setPaymentAmount("");
    await onRefresh();setSaving(false);
  }
  async function openInvoice(invoiceId:string) {
    if(!supabase)return;setSelectedInvoiceId(invoiceId);setDetailBusy(true);
    const {data,error}=await supabase.from("pos_invoice_items").select("id,invoice_id,item_name,variant_name,imei_number,quantity,returned_quantity,unit_price,line_total").eq("invoice_id",invoiceId).order("created_at");
    if(error)setMessage(error.message);else setInvoiceItems(data||[]);
    setDetailBusy(false);
  }
  async function markDelivered(invoiceId:string){
    if(!supabase)return;setActionBusy(true);setMessage("");
    const {error}=await supabase.rpc("pos_mark_delivered",{p_invoice_id:invoiceId});
    if(error)setMessage(error.message);else{setMessage("Invoice marked as delivered.");await onRefresh();}
    setActionBusy(false);
  }
  async function submitPayment(e:FormEvent) {
    e.preventDefault();setMessage("");
    if(!supabase||!selectedInvoiceId||Number(collectAmount)<=0)return;
    setActionBusy(true);
    const {error}=await supabase.rpc("pos_add_payment",{p_invoice_id:selectedInvoiceId,p_amount:Number(collectAmount),p_method:collectMethod,p_reference:collectReference||null,p_notes:null});
    if(error)setMessage(error.message);else{setMessage("Payment recorded successfully.");setCollectAmount("");setCollectReference("");await onRefresh();}
    setActionBusy(false);
  }
  async function submitReturn(e:FormEvent) {
    e.preventDefault();setMessage("");
    if(!supabase||!returnItemId||Number(returnQty)<=0)return;
    setActionBusy(true);
    const {error}=await supabase.rpc("pos_return_item",{p_invoice_item_id:returnItemId,p_quantity:Number(returnQty),p_reason:returnReason||null,p_refund_amount:Number(refundAmount||0)});
    if(error)setMessage(error.message);else{setMessage("Customer return saved and stock restored.");setReturnItemId("");setReturnQty("1");setReturnReason("");setRefundAmount("0");await onRefresh();if(selectedInvoiceId)await openInvoice(selectedInvoiceId);}
    setActionBusy(false);
  }
  async function receiveStock(e:FormEvent) {
    e.preventDefault();setMessage("");
    if(!supabase || !stockName.trim() || Number(stockQty)<=0){setMessage("Product name and valid quantity are required.");return;}
    setStockBusy(true);
    const product=products.find(p=>p.id===stockProductId);
    const {error}=await supabase.rpc("pos_receive_stock",{p_stock:{product_id:stockProductId||null,item_name:stockName.trim(),imei_1:stockImei.trim()||null,quantity:Number(stockQty),purchase_cost:Number(stockCost||0),selling_price:Number(stockPrice||0),supplier_id:stockSupplierId||null,supplier_name:suppliers.find(s=>String(s.id)===stockSupplierId)?.name||null}});
    if(error){setMessage(error.message);setStockBusy(false);return;}
    setMessage("Stock successfully received.");
    setStockName("");setStockImei("");setStockQty("1");setStockCost("");setStockPrice("");setStockProductId("");setStockSupplierId("");
    await onRefresh();setStockBusy(false);
  }
  if (page === "Products & Stock") return <><SectionHeader title="POS Products & Stock" description="Live inventory from the dedicated POS stock ledger."/><div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search stock or IMEI"/></div><span className="count-pill">{stock.filter(s=>s.stock_status==="in_stock" && Number(s.quantity)>0).length} available stock rows</span><button className="primary-button" onClick={()=>onNavigate("Receive Stock")}>Receive Stock</button></div><div className="data-table"><div className="table-head"><span>Product</span><span>IMEI</span><span>Qty</span><span>Cost / Sale</span></div>{stock.filter(s=>[s.item_name,s.imei_1||""].join(" ").toLowerCase().includes(search.toLowerCase())).map(s=><div className="table-row" key={s.id}><strong>{s.item_name}{s.variant_name ? " · "+s.variant_name:""}</strong><span>{s.imei_1||"Bulk stock"}</span><span>{s.quantity} · {s.stock_status}</span><span>{money(s.purchase_cost)} / {money(s.selling_price)}</span></div>)}{!stock.length && <EmptyState text="POS stock is empty. Use Receive Stock to add opening stock; legacy purchase records are not automatically copied."/>}</div></>;
  if (page === "New Sale") return <><SectionHeader title="Create POS Invoice" description="Create an independent POS invoice. Approved verification is optional; walk-in customers are supported. Previously confirmed advance is prefilled as a payment."/><form className="panel form-grid" onSubmit={submitInvoice}><label className="field-label">Approved verification (optional)<select className="form-select" value={verificationId} onChange={e=>{setVerificationId(e.target.value);const v=verifications.find(x=>String(x.id)===e.target.value);if(v){setCustomerName(v.customer_name||v.name||"");setCustomerPhone(v.contact||v.phone||"");if(v.advance_received&&Number(v.advance_amount)>0)setPaymentAmount(String(v.advance_amount));}}}><option value="">Walk-in customer</option>{verifications.map(v=><option key={v.id} value={v.id}>{v.customer_name||v.name||"Customer #"+v.id} — {v.product_name||"Product"}</option>)}</select></label><label className="field-label">Customer name<input className="form-input" value={customerName} onChange={e=>setCustomerName(e.target.value)} required/></label><label className="field-label">Customer phone<input className="form-input" value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)}/></label><label className="field-label">Available stock<select className="form-select" value={stockItemId} onChange={e=>setStockItemId(e.target.value)} required><option value="">Select stock item</option>{stock.filter(s=>s.stock_status==="in_stock"&&Number(s.quantity)>0).map(s=><option key={s.id} value={s.id}>{s.item_name} {s.imei_1?"· IMEI "+s.imei_1:""} · Qty {s.quantity}</option>)}</select></label><label className="field-label">Quantity<input className="form-input" type="number" min="0.001" step="0.001" max={selectedStock?.quantity||1} value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label className="field-label">Received payment (PKR)<input className="form-input" type="number" min="0" max={total} value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/></label><label className="field-label">Payment method<select className="form-select" value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option><option value="easypaisa">Easypaisa</option><option value="jazzcash">JazzCash</option><option value="other">Other</option></select></label><div className="form-summary"><span>Invoice total</span><strong>{money(total)}</strong></div>{message&&<div className="notice compact">{message}</div>}<button className="primary-button" type="submit" disabled={saving||!stock.length}>{saving?"Saving invoice…":"Create invoice"}</button><p className="muted">Invoice, items, payment and stock deduction are processed together by a database transaction. Selecting a verification does not edit the original verification row.</p></form></>;
  if (page === "Invoices") return <><SectionHeader title="POS Invoice History" description="Open an invoice to print it, collect another payment or process a customer return."/><div className="data-table"><div className="table-head"><span>Invoice</span><span>Customer</span><span>Total / Paid</span><span>Balance / Actions</span></div>{invoices.map(i=><div className="table-row" key={i.id}><strong>{i.invoice_no}</strong><span>{i.customer_name} · {i.invoice_date}</span><span>{money(i.total_amount)} / {money(i.paid_amount)}</span><span>{money(i.balance_amount)} · {i.payment_status}<small>{i.delivery_status||"awaiting_delivery"}</small> <button className="small-button" onClick={()=>void openInvoice(i.id)}>View / Print</button>{i.delivery_status!=="delivered"&&i.status==="posted"&&<button className="small-button" disabled={actionBusy} onClick={()=>void markDelivered(i.id)}>Mark Delivered</button>}</span></div>)}{!invoices.length&&<EmptyState text="No POS invoices have been created yet."/>}</div>{selectedInvoiceId&&<div className="panel invoice-print-area"><div className="toolbar"><SectionHeader title="Invoice Details" description={invoices.find(i=>i.id===selectedInvoiceId)?.invoice_no||""}/><button className="secondary-button" onClick={()=>window.print()}>Print Invoice</button></div>{detailBusy?<p>Loading invoice items…</p>:<><div className="invoice-heading"><strong>Adeel Mobile</strong><span>{invoices.find(i=>i.id===selectedInvoiceId)?.invoice_no}</span></div><p>Customer: {invoices.find(i=>i.id===selectedInvoiceId)?.customer_name}</p><div className="data-table"><div className="table-head"><span>Product</span><span>IMEI</span><span>Qty / Returned</span><span>Amount</span></div>{invoiceItems.map(it=><div className="table-row" key={it.id}><strong>{it.item_name}{it.variant_name?" · "+it.variant_name:""}</strong><span>{it.imei_number||"—"}</span><span>{it.quantity} / {it.returned_quantity}</span><span>{money(it.line_total)}</span></div>)}</div><div className="invoice-totals"><p>Total: <strong>{money(invoices.find(i=>i.id===selectedInvoiceId)?.total_amount)}</strong></p><p>Paid: <strong>{money(invoices.find(i=>i.id===selectedInvoiceId)?.paid_amount)}</strong></p><p>Balance: <strong>{money(invoices.find(i=>i.id===selectedInvoiceId)?.balance_amount)}</strong></p></div></>}</div>}<div className="grid-two"><form className="panel form-grid" onSubmit={submitPayment}><SectionHeader title="Collect Payment" description="Choose an invoice from the history first."/><label className="field-label">Invoice<select className="form-select" value={selectedInvoiceId} onChange={e=>void openInvoice(e.target.value)}><option value="">Select invoice</option>{invoices.filter(i=>i.balance_amount>0).map(i=><option key={i.id} value={i.id}>{i.invoice_no} · {i.customer_name} · Due {money(i.balance_amount)}</option>)}</select></label><label className="field-label">Amount (PKR)<input className="form-input" type="number" min="1" max={invoices.find(i=>i.id===selectedInvoiceId)?.balance_amount||undefined} value={collectAmount} onChange={e=>setCollectAmount(e.target.value)}/></label><label className="field-label">Method<select className="form-select" value={collectMethod} onChange={e=>setCollectMethod(e.target.value)}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option><option value="easypaisa">Easypaisa</option><option value="jazzcash">JazzCash</option><option value="other">Other</option></select></label><label className="field-label">Reference<input className="form-input" value={collectReference} onChange={e=>setCollectReference(e.target.value)}/></label><button className="primary-button" disabled={actionBusy||!selectedInvoiceId}>{actionBusy?"Saving…":"Record Payment"}</button></form><form className="panel form-grid" onSubmit={submitReturn}><SectionHeader title="Customer Return" description="Select an invoice item; only unreturned quantity can be returned."/><label className="field-label">Invoice item<select className="form-select" value={returnItemId} onChange={e=>setReturnItemId(e.target.value)}><option value="">Select item from opened invoice</option>{invoiceItems.filter(i=>i.quantity>i.returned_quantity).map(i=><option key={i.id} value={i.id}>{i.item_name} · Remaining {i.quantity-i.returned_quantity}</option>)}</select></label><label className="field-label">Return quantity<input className="form-input" type="number" min="0.001" step="0.001" value={returnQty} onChange={e=>setReturnQty(e.target.value)}/></label><label className="field-label">Refund amount (PKR)<input className="form-input" type="number" min="0" value={refundAmount} onChange={e=>setRefundAmount(e.target.value)}/></label><label className="field-label">Reason<input className="form-input" value={returnReason} onChange={e=>setReturnReason(e.target.value)}/></label><button className="primary-button" disabled={actionBusy||!returnItemId}>{actionBusy?"Saving…":"Process Return"}</button></form></div>{message&&<div className="notice compact">{message}</div>}</>;
  if (page === "Payments") return <><SectionHeader title="POS Payment History" description="Confirmed POS payments; Sale Department transactions are not included."/><div className="data-table"><div className="table-head"><span>Invoice</span><span>Payment Date</span><span>Method / Ref</span><span>Amount / Status</span></div>{payments.map(p=><div className="table-row" key={p.id}><strong>{invoices.find(i=>i.id===p.invoice_id)?.invoice_no||"POS invoice"}</strong><span>{new Date(p.payment_date).toLocaleString("en-PK")}</span><span>{p.payment_method} · {p.payment_reference||"—"}</span><span>{money(p.amount)} · {p.status}</span></div>)}{!payments.length&&<EmptyState text="No POS payments recorded yet."/>}</div></>;
  if (page === "Customer Returns") return <><SectionHeader title="Customer Return History" description="POS customer returns with stock restoration records."/><div className="data-table"><div className="table-head"><span>Invoice</span><span>Returned Qty</span><span>Refund</span><span>Date / Reason</span></div>{customerReturns.map(r=><div className="table-row" key={r.id}><strong>{invoices.find(i=>i.id===r.invoice_id)?.invoice_no||"POS invoice"}</strong><span>{r.quantity}</span><span>{money(r.refund_amount)}</span><span>{new Date(r.created_at).toLocaleDateString("en-PK")} · {r.reason||"—"}</span></div>)}{!customerReturns.length&&<EmptyState text="No customer returns recorded yet."/>}</div></>;
  if (page === "Receive Stock") return <><SectionHeader title="Receive POS Stock" description="Add stock to the separate POS inventory ledger. Existing website catalogue records remain untouched."/><form className="panel form-grid" onSubmit={receiveStock}><label className="field-label">Product name<input className="form-input" value={stockName} onChange={e=>setStockName(e.target.value)} required placeholder="e.g. Samsung A26 5G"/></label><label className="field-label">Link catalogue product (optional)<select className="form-select" value={stockProductId} onChange={e=>{setStockProductId(e.target.value);const p=products.find(x=>x.id===e.target.value);if(p)setStockName(p.model_name);}}><option value="">No catalogue link</option>{products.map(p=><option key={p.id} value={p.id}>{p.model_name}</option>)}</select></label><label className="field-label">IMEI / Serial (optional)<input className="form-input" value={stockImei} onChange={e=>setStockImei(e.target.value)}/></label><label className="field-label">Quantity<input className="form-input" type="number" min="0.001" step="0.001" value={stockQty} onChange={e=>setStockQty(e.target.value)}/></label><label className="field-label">Supplier<select className="form-select" value={stockSupplierId} onChange={e=>setStockSupplierId(e.target.value)}><option value="">Cash in Hand / none</option>{suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="field-label">Purchase cost (PKR)<input className="form-input" type="number" min="0" value={stockCost} onChange={e=>setStockCost(e.target.value)}/></label><label className="field-label">Selling price (PKR)<input className="form-input" type="number" min="0" value={stockPrice} onChange={e=>setStockPrice(e.target.value)}/></label>{message&&<div className="notice compact">{message}</div>}<button className="primary-button" type="submit" disabled={stockBusy}>{stockBusy?"Saving stock…":"Receive stock"}</button></form></>;
  if (page === "Purchases") return <><SectionHeader title="Purchases" description="Purchase history from the existing POS purchasing table."/><div className="data-table"><div className="table-head"><span>Product</span><span>Supplier</span><span>Qty / Cost</span><span>Date / Stock</span></div>{purchases.map(p=><div className="table-row" key={p.id}><strong>{[p.brand_name,p.model_name].filter(Boolean).join(" ") || `Variant #${p.id}`}</strong><span>{p.supplier_name || "—"}</span><span>{p.quantity || 0} · {money(p.cost_price)}</span><span>{p.purchase_date ? new Date(p.purchase_date).toLocaleDateString("en-PK"):"—"} · {p.is_sold ? "Sold":"Available"}</span></div>)}{!purchases.length && <EmptyState text="No purchase rows returned or access is restricted."/>}</div></>;
  if (page === "Suppliers") return <><SectionHeader title="Suppliers" description="Supplier directory from the existing database."/><div className="product-grid">{suppliers.map(s=><div className="product-card" key={s.id}><div className="product-symbol"><Users size={20}/></div><strong>{s.name}</strong><small>{s.contact || "No contact saved"}</small></div>)}{!suppliers.length && <EmptyState text="No suppliers returned or access is restricted."/>}</div></>;
  if (page === "Returns") return <><SectionHeader title="Purchase Returns" description="Existing purchase-return history. Creating returns will be enabled after stock and accounting safeguards are completed."/><div className="data-table"><div className="table-head"><span>Product</span><span>Supplier</span><span>Return amount</span><span>Date / Reason</span></div>{returns.map(r=><div className="table-row" key={r.id}><strong>{[r.brand_name,r.model_name].filter(Boolean).join(" ") || "—"}</strong><span>{r.supplier_name || "—"}</span><strong>{money(r.return_amount)}</strong><span>{r.return_date ? new Date(r.return_date).toLocaleDateString("en-PK"):"—"} · {r.reason || "—"}</span></div>)}{!returns.length && <EmptyState text="No purchase returns returned or access is restricted."/>}</div></>;
  return <><div className="stat-grid"><StatCard label="Products" value={String(products.length)} caption="Latest 100 catalogue records" icon={Boxes}/><StatCard label="POS workflow" value="Separate" caption="Independent from Sale" icon={ShoppingCart}/><StatCard label="Invoice link" value="Shared" caption="Approved verification selector" icon={ShieldCheck}/></div><div className="panel"><SectionHeader title="POS Department" description="Point of sale, products, purchases, suppliers and returns."/><div className="quick-links"><QuickLink icon={CreditCard} title="New Sale" text="Open the billing workflow" onClick={()=>onNavigate("New Sale")}/><QuickLink icon={Boxes} title="Products & Stock" text="Browse product catalogue" onClick={()=>onNavigate("Products & Stock")}/><QuickLink icon={Package} title="Purchases" text="Receive stock from suppliers" onClick={()=>onNavigate("Purchases")}/></div></div></>;
}

function SettingsContent({page,userEmail,auditRecords,settings,roles,permissions,accounts,userPermissions,currentUserId,onSave,onSaveRole,onTogglePermission,onClearPermission}:{page:string;userEmail:string;auditRecords:AuditRecord[];settings:ImsSetting[];roles:BizRole[];permissions:BizPermission[];accounts:BizAccount[];userPermissions:BizUserPermission[];currentUserId:string;onSave:(key:string,value:Record<string,unknown>)=>Promise<void>;onSaveRole:(userId:string,roleKey:string)=>Promise<void>;onTogglePermission:(userId:string,key:string,allowed:boolean)=>Promise<void>;onClearPermission:(userId:string,key:string)=>Promise<void>}) {
  const [calcDraft,setCalcDraft]=useState<Record<string,any>>({});
  const [profitDraft,setProfitDraft]=useState<Record<string,any>>({});
  const [selectedUser,setSelectedUser]=useState("");
  const [permissionFilter,setPermissionFilter]=useState("all");
  const [saveBusy,setSaveBusy]=useState(false);
  const [settingsMessage,setSettingsMessage]=useState("");
  const [permissionMessage,setPermissionMessage]=useState("");
  useEffect(()=>{
    const calc=settings.find(s=>s.key==="calc")?.value||{};
    const profit=settings.find(s=>s.key==="profit")?.value||{};
    setCalcDraft(JSON.parse(JSON.stringify(calc)));
    setProfitDraft(JSON.parse(JSON.stringify(profit)));
  },[settings]);
  useEffect(()=>{if(!selectedUser&&accounts.length)setSelectedUser(accounts[0].user_id);},[accounts,selectedUser]);
  async function saveSetting(key:string,value:Record<string,any>){
    setSaveBusy(true);setSettingsMessage("");
    try{await onSave(key,value);setSettingsMessage("Settings saved successfully.");}
    catch(e){setSettingsMessage(e instanceof Error?e.message:"Settings could not be saved.");}
    setSaveBusy(false);
  }
  async function changePermission(key:string,allowed:boolean){
    if(!selectedUser)return;setPermissionMessage("");
    try{await onTogglePermission(selectedUser,key,allowed);setPermissionMessage("Permission updated.");}
    catch(e){setPermissionMessage(e instanceof Error?e.message:"Permission could not be updated.");}
  }
  async function resetPermission(key:string){
    if(!selectedUser)return;setPermissionMessage("");
    try{await onClearPermission(selectedUser,key);setPermissionMessage("Permission reset to role default.");}
    catch(e){setPermissionMessage(e instanceof Error?e.message:"Permission could not be reset.");}
  }
  if (page === "Activity Log") return <><SectionHeader title="Activity Log" description="Recent activity records available to the signed-in account."/><div className="data-table"><div className="table-head"><span>Action</span><span>Details</span><span>Date</span><span>Source</span></div>{auditRecords.map(a=><div className="table-row" key={a.id}><strong>{a.action || "Activity"}</strong><span>{typeof a.detail === "string" ? a.detail : a.detail ? JSON.stringify(a.detail) : "—"}</span><span>{a.created_at ? new Date(a.created_at).toLocaleString("en-PK"):"—"}</span><span>IMS log</span></div>)}{!auditRecords.length && <EmptyState text="No activity rows returned or access is restricted."/>}</div></>;
  if (page === "Users & Permissions") return <><SectionHeader title="Users & Permissions" description="Manage role assignments and explicit permission overrides for existing application accounts."/><div className="panel form-grid"><label className="field-label">Select user<select className="form-select" value={selectedUser} onChange={e=>setSelectedUser(e.target.value)}><option value="">Select account</option>{accounts.map(a=><option key={a.user_id} value={a.user_id}>{a.display_name||a.username} · {a.username}</option>)}</select></label>{selectedUser&&<label className="field-label">Assigned role<select className="form-select" value={accounts.find(a=>a.user_id===selectedUser)?.role_key||""} onChange={e=>void onSaveRole(selectedUser,e.target.value)}>{roles.map(r=><option key={r.role_key} value={r.role_key}>{r.label}</option>)}</select></label>}<p className="muted">Accounts are read from the existing business access tables. New login identities must first be created securely through Supabase Auth; this screen does not create passwords or expose legacy PIN fields.</p></div>{selectedUser?<><div className="toolbar"><label className="field-label">Permission module<select className="form-select" value={permissionFilter} onChange={e=>setPermissionFilter(e.target.value)}><option value="all">All modules</option>{Array.from(new Set(permissions.map(p=>p.module))).map(m=><option key={m} value={m}>{m}</option>)}</select></label></div><div className="data-table"><div className="table-head"><span>Permission</span><span>Module</span><span>Explicit override</span><span>Action</span></div>{permissions.filter(p=>permissionFilter==="all"||p.module===permissionFilter).map(p=>{const override=userPermissions.find(x=>x.user_id===selectedUser&&x.permission_key===p.permission_key);return <div className="table-row" key={p.permission_key}><strong>{p.label||p.permission_key}<small>{p.permission_key}</small></strong><span>{p.module}</span><span><label className="inline-check"><input type="checkbox" checked={override?.allowed===true} onChange={e=>void changePermission(p.permission_key,e.target.checked)}/>{override?override.allowed?"Allowed":"Denied":"Inherit role"}</label></span><span>{override&&<button className="small-button" onClick={()=>void resetPermission(p.permission_key)}>Reset</button>}</span></div>;})}{!permissions.length&&<EmptyState text="No permission definitions returned or administrator access is required."/>}</div>{permissionMessage&&<div className="notice compact">{permissionMessage}</div>}</>:<EmptyState text="No user accounts are visible. Administrator access may be required."/>}</>;
  if (page === "Help & About") return <><SectionHeader title="Help & About" description="Application information and safe usage guidance."/><div className="panel"><h3>Adeel Mobile Management 2027</h3><p className="muted">Mobile-friendly management workspace for Sale, POS and Settings. Sign-in and data access are controlled by Supabase Auth and database Row Level Security.</p><p className="muted">Never share passwords, service-role keys or private API secrets. Use only authorized administrator accounts to manage permissions.</p></div></>;
  return <><div className="panel settings-panel"><SectionHeader title="General Settings" description="Existing calculator and profit configuration, with administrator-only saving."/><div className="setting-row"><div><strong>Application</strong><small>Adeel Mobile Management 2027</small></div><span className="status good">Active</span></div><div className="setting-row"><div><strong>Supabase project</strong><small>nqihozwbdrvpyalctwbc</small></div><span className="status good">Configured URL</span></div><div className="setting-row"><div><strong>Signed-in account</strong><small>{userEmail}</small></div><span className="status">Authenticated</span></div><div className="setting-row"><div><strong>Security</strong><small>Supabase Auth + existing Row Level Security</small></div><span className="status good">Enforced</span></div></div><div className="panel form-grid"><SectionHeader title="Installment Calculator" description="Edit the existing calculation settings; blank values remain unset."/><label className="field-label">Advance percentage<input className="form-input" type="number" min="0" max="100" value={calcDraft.advance_percent??""} onChange={e=>setCalcDraft(v=>({...v,advance_percent:e.target.value===""?null:Number(e.target.value)}))}/></label><label className="field-label">Rounding<input className="form-input" type="number" min="0" step="1" value={calcDraft.rounding??""} onChange={e=>setCalcDraft(v=>({...v,rounding:e.target.value===""?null:Number(e.target.value)}))}/></label>{[3,6,9].map(month=> <label className="field-label" key={month}>{month} months markup (%)<input className="form-input" type="number" min="0" step="0.01" value={calcDraft.markup?.[String(month)]??""} onChange={e=>setCalcDraft(v=>({...v,markup:{...(v.markup||{}),[String(month)]:e.target.value===""?null:Number(e.target.value)}}))}/></label>)}<button className="primary-button" disabled={saveBusy} onClick={()=>void saveSetting("calc",calcDraft)}>{saveBusy?"Saving…":"Save Calculator Settings"}</button></div><div className="panel form-grid"><SectionHeader title="Profit Settings" description="Existing profit settings. Posting remains disabled unless explicitly enabled by an administrator."/><label className="field-label">Base profit (PKR)<input className="form-input" type="number" min="0" step="0.01" value={profitDraft.base??""} onChange={e=>setProfitDraft(v=>({...v,base:e.target.value===""?null:Number(e.target.value)}))}/></label><label className="field-label">Enable profit posting<select className="form-select" value={profitDraft.posting_enabled?"true":"false"} onChange={e=>setProfitDraft(v=>({...v,posting_enabled:e.target.value==="true"}))}><option value="false">Disabled</option><option value="true">Enabled</option></select></label><button className="primary-button" disabled={saveBusy} onClick={()=>void saveSetting("profit",profitDraft)}>{saveBusy?"Saving…":"Save Profit Settings"}</button></div>{settingsMessage&&<div className="notice compact">{settingsMessage}</div>}<div className="notice"><CheckCircle2 size={18}/><div><strong>Existing database preserved</strong><p>These controls update only the existing calc/profit settings keys. Customer and sales records are not changed.</p></div></div></>;
}

function QuickLink({icon:Icon,title,text,onClick}:{icon:typeof LayoutDashboard;title:string;text:string;onClick:()=>void}) { return <button className="quick-link" onClick={onClick}><span className="quick-icon"><Icon size={19}/></span><span><strong>{title}</strong><small>{text}</small></span><ChevronDown className="quick-arrow" size={16}/></button>; }
function Placeholder({title,description,icon:Icon}:{title:string;description:string;icon:typeof LayoutDashboard}) { return <div className="placeholder panel"><span className="placeholder-icon"><Icon size={26}/></span><h2>{title}</h2><p>{description}</p><span className="status">Module setup in progress</span></div>; }
function EmptyState({text}:{text:string}) { return <div className="empty-state">{text}</div>; }

export default App;
