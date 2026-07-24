import {
  Boxes,
  ClipboardCheck,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  Plus,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom';

import { api, type AuditLog, type Page, type Product, type PurchaseRequest, type Supplier } from './api';
import { useAuth } from './auth';
import { useApiResource } from './hooks/use-api-resource';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

function Feedback({ error, success }: { error?: string; success?: string }) {
  if (error) return <div className="alert error">{error}</div>;
  if (success) return <div className="alert success">{success}</div>;
  return null;
}

function Loading() {
  return (
    <div className="loading">
      <span /> Loading data…
    </div>
  );
}

function Pager({ meta, onPage }: { meta: Page<unknown>['meta']; onPage: (page: number) => void }) {
  return (
    <div className="pager">
      <span>{meta.total} records</span>
      <button disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </button>
      <strong>
        {meta.page} / {Math.max(meta.pages, 1)}
      </strong>
      <button disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>
        Next
      </button>
    </div>
  );
}

function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <section className="login-card">
        <div className="logo-mark">
          <Boxes /> ProcureFlow
        </div>
        <h1>Welcome back</h1>
        <p>Sign in to manage procurement and inventory.</p>
        <Feedback error={error} />
        <form onSubmit={submit}>
          <label>
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>
          <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </section>
    </div>
  );
}

function ProtectedLayout() {
  const { user, loading, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const links = [
    ['/', 'Dashboard', LayoutDashboard],
    ['/products', 'Products & stock', PackagePlus],
    ['/suppliers', 'Suppliers', Truck],
    ['/requests', 'Purchase requests', ClipboardCheck],
    ['/audit', 'Audit trail', FileClock],
  ] as const;
  return (
    <div className="app-shell">
      <button className="menu-button" onClick={() => setMenu(true)}>
        <Menu />
      </button>
      <aside className={menu ? 'open' : ''}>
        <button className="close-menu" onClick={() => setMenu(false)}>
          <X />
        </button>
        <div className="brand">
          <Boxes /> ProcureFlow
        </div>
        <nav>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenu(false)}>
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="profile">
          <strong>{user.name}</strong>
          <span>{user.email}</span>
          <small>{user.role}</small>
          <button onClick={() => void logout()}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <p>{subtitle}</p>
        <h1>{title}</h1>
      </div>
      {action}
    </header>
  );
}

interface DashboardData {
  metrics: { products: number; lowStock: number; pendingApproval: number; requestedAmount: string };
  recentRequests: PurchaseRequest[];
  lowStockProducts: Product[];
}
function DashboardPage() {
  const state = useApiResource<DashboardData>('/dashboard');
  if (state.loading) return <Loading />;
  return (
    <>
      <PageHeader
        title="Procurement overview"
        subtitle="Operations workspace"
        action={
          <Link className="button" to="/requests/new">
            <Plus size={17} /> New request
          </Link>
        }
      />
      <Feedback error={state.error} />
      {state.data && (
        <>
          <div className="metrics">
            {[
              ['Active products', state.data.metrics.products],
              ['Low stock', state.data.metrics.lowStock],
              ['Pending approvals', state.data.metrics.pendingApproval],
              ['Requested amount', money.format(Number(state.data.metrics.requestedAmount))],
            ].map(([label, value]) => (
              <article key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </article>
            ))}
          </div>
          <div className="grid">
            <section className="panel">
              <h2>Recent purchase requests</h2>
              <RequestTable requests={state.data.recentRequests} />
            </section>
            <section className="panel">
              <h2>Inventory attention</h2>
              {state.data.lowStockProducts.length ? (
                state.data.lowStockProducts.map((product) => (
                  <Link className="stock-row" key={product.id} to={`/products?search=${product.sku}`}>
                    <span>
                      {product.name}
                      <small>{product.sku}</small>
                    </span>
                    <strong>
                      {Number(product.currentStock)} / {Number(product.minimumStock)}
                    </strong>
                  </Link>
                ))
              ) : (
                <Empty text="All products are above minimum stock." />
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}

function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="search">
      <Search size={17} />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}
function Status({ value }: { value: string }) {
  return <span className={`status ${value.toLowerCase()}`}>{value.replace('_', ' ')}</span>;
}

function ProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(new URLSearchParams(location.search).get('search') ?? '');
  const [modal, setModal] = useState<Product | 'new' | null>(null);
  const state = useApiResource<Page<Product>>(
    `/products?page=${page}&limit=10&search=${encodeURIComponent(search)}`,
  );
  return (
    <>
      <PageHeader
        title="Products & stock"
        subtitle="Catalog and inventory control"
        action={
          <button onClick={() => setModal('new')}>
            <Plus size={17} /> Add product
          </button>
        }
      />
      <div className="toolbar">
        <SearchBar
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search SKU or product…"
        />
      </div>
      <Feedback error={state.error} />
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <section className="panel">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Stock</th>
                  <th>Minimum</th>
                  <th>Unit cost</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((product) => (
                  <tr key={product.id}>
                    <td>{product.sku}</td>
                    <td>
                      <strong>{product.name}</strong>
                    </td>
                    <td>
                      {Number(product.currentStock)} {product.unit}
                    </td>
                    <td>{Number(product.minimumStock)}</td>
                    <td>{money.format(Number(product.unitCost))}</td>
                    <td>
                      <button className="secondary" onClick={() => setModal(product)}>
                        Move stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!state.data.data.length && <Empty text="No products found." />}
            <Pager meta={state.data.meta} onPage={setPage} />
          </section>
        )
      )}
      {modal === 'new' && <ProductModal close={() => setModal(null)} done={state.reload} />}{' '}
      {modal && modal !== 'new' && (
        <StockModal product={modal} close={() => setModal(null)} done={state.reload} />
      )}
    </>
  );
}

function ProductModal({ close, done }: { close: () => void; done: () => void }) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    try {
      await api('/products', {
        method: 'POST',
        body: JSON.stringify({
          sku: values.get('sku'),
          name: values.get('name'),
          description: values.get('description'),
          unit: values.get('unit'),
          minimumStock: Number(values.get('minimumStock')),
          unitCost: Number(values.get('unitCost')),
        }),
      });
      done();
      close();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  return (
    <Modal title="Add product" close={close}>
      <Feedback error={error} />
      <form onSubmit={submit} className="form-grid">
        <label>
          SKU
          <input name="sku" required />
        </label>
        <label>
          Name
          <input name="name" required minLength={2} />
        </label>
        <label>
          Description
          <input name="description" />
        </label>
        <label>
          Unit
          <input name="unit" required defaultValue="EA" />
        </label>
        <label>
          Minimum stock
          <input name="minimumStock" type="number" min="0" step=".001" required />
        </label>
        <label>
          Unit cost
          <input name="unitCost" type="number" min="0" step=".01" required />
        </label>
        <button>Save product</button>
      </form>
    </Modal>
  );
}

function StockModal({ product, close, done }: { product: Product; close: () => void; done: () => void }) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    try {
      await api(`/products/${product.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({
          type: values.get('type'),
          quantity: Number(values.get('quantity')),
          reason: values.get('reason'),
        }),
      });
      done();
      close();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  return (
    <Modal title={`Move stock — ${product.name}`} close={close}>
      <Feedback error={error} />
      <p>
        Current stock:{' '}
        <strong>
          {Number(product.currentStock)} {product.unit}
        </strong>
      </p>
      <form onSubmit={submit}>
        <label>
          Movement
          <select name="type">
            <option value="INBOUND">Inbound</option>
            <option value="OUTBOUND">Outbound</option>
            <option value="ADJUSTMENT">Set balance</option>
          </select>
        </label>
        <label>
          Quantity
          <input name="quantity" type="number" min=".001" step=".001" required />
        </label>
        <label>
          Reason
          <textarea name="reason" required minLength={3} />
        </label>
        <button>Confirm movement</button>
      </form>
    </Modal>
  );
}

function SuppliersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const state = useApiResource<Page<Supplier>>(
    `/suppliers?page=${page}&limit=10&search=${encodeURIComponent(search)}`,
  );
  return (
    <>
      <PageHeader
        title="Suppliers"
        subtitle="Vendor directory"
        action={
          <button onClick={() => setModal(true)}>
            <Plus size={17} /> Add supplier
          </button>
        }
      />
      <div className="toolbar">
        <SearchBar
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search name, tax ID or email…"
        />
      </div>
      <Feedback error={state.error} />
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <section className="card-list">
            {state.data.data.map((supplier) => (
              <article className="panel" key={supplier.id}>
                <h2>{supplier.name}</h2>
                <p>{supplier.taxId}</p>
                <p>
                  {supplier.contactName || 'No contact'} · {supplier.email || 'No email'}
                </p>
                <small>{supplier.products.length} linked products</small>
              </article>
            ))}
            {!state.data.data.length && <Empty text="No suppliers found." />}
            <Pager meta={state.data.meta} onPage={setPage} />
          </section>
        )
      )}
      {modal && <SupplierModal close={() => setModal(false)} done={state.reload} />}
    </>
  );
}

function SupplierModal({ close, done }: { close: () => void; done: () => void }) {
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api('/suppliers', { method: 'POST', body: JSON.stringify(values) });
      done();
      close();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  return (
    <Modal title="Add supplier" close={close}>
      <Feedback error={error} />
      <form onSubmit={submit}>
        <label>
          Name
          <input name="name" minLength={2} required />
        </label>
        <label>
          Tax ID
          <input name="taxId" minLength={3} required />
        </label>
        <label>
          Contact name
          <input name="contactName" />
        </label>
        <label>
          Email
          <input name="email" type="email" />
        </label>
        <label>
          Phone
          <input name="phone" />
        </label>
        <button>Save supplier</button>
      </form>
    </Modal>
  );
}

function RequestTable({ requests }: { requests: PurchaseRequest[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Title</th>
          <th>Department</th>
          <th>Amount</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {requests.map((request) => (
          <tr key={request.id}>
            <td>
              <Link to={`/requests/${request.id}`}>{request.code}</Link>
            </td>
            <td>{request.title}</td>
            <td>{request.department}</td>
            <td>{money.format(Number(request.totalAmount))}</td>
            <td>
              <Status value={request.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RequestsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const state = useApiResource<Page<PurchaseRequest>>(
    `/purchase-requests?page=${page}&limit=10&search=${encodeURIComponent(search)}&status=${status}`,
  );
  return (
    <>
      <PageHeader
        title="Purchase requests"
        subtitle="Request and approval workflow"
        action={
          <Link className="button" to="/requests/new">
            <Plus size={17} /> New request
          </Link>
        }
      />
      <div className="toolbar">
        <SearchBar
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search code, title or department…"
        />
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'ORDERED', 'RECEIVED', 'CANCELLED'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </div>
      <Feedback error={state.error} />
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <section className="panel">
            <RequestTable requests={state.data.data} />
            {!state.data.data.length && <Empty text="No purchase requests found." />}
            <Pager meta={state.data.meta} onPage={setPage} />
          </section>
        )
      )}
    </>
  );
}

function NewRequestPage() {
  const navigate = useNavigate();
  const products = useApiResource<Page<Product>>('/products?limit=100');
  const [items, setItems] = useState([{ productId: '', quantity: 1, unitPrice: 0 }]);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (items.some((item) => !item.productId || item.quantity <= 0))
      return setError('Complete every request item.');
    try {
      const request = await api<PurchaseRequest>('/purchase-requests', {
        method: 'POST',
        body: JSON.stringify({
          title: values.get('title'),
          justification: values.get('justification'),
          department: values.get('department'),
          items,
        }),
      });
      navigate(`/requests/${request.id}`);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  function updateItem(index: number, patch: Partial<(typeof items)[number]>) {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  }
  return (
    <>
      <PageHeader title="New purchase request" subtitle="Create a draft request" />
      <Feedback error={error || products.error} />
      <form className="panel request-form" onSubmit={submit}>
        <label>
          Title
          <input name="title" minLength={3} required />
        </label>
        <label>
          Department
          <input name="department" minLength={2} required />
        </label>
        <label>
          Business justification
          <textarea name="justification" minLength={5} required />
        </label>
        <h2>Items</h2>
        {items.map((item, index) => (
          <div className="item-row" key={index}>
            <select
              value={item.productId}
              onChange={(event) => {
                const product = products.data?.data.find((value) => value.id === event.target.value);
                updateItem(index, {
                  productId: event.target.value,
                  unitPrice: Number(product?.unitCost ?? 0),
                });
              }}
              required
            >
              <option value="">Select product</option>
              {products.data?.data.map((product) => (
                <option value={product.id} key={product.id}>
                  {product.sku} — {product.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Quantity"
              type="number"
              min=".001"
              step=".001"
              value={item.quantity}
              onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
            />
            <input
              aria-label="Unit price"
              type="number"
              min="0"
              step=".01"
              value={item.unitPrice}
              onChange={(event) => updateItem(index, { unitPrice: Number(event.target.value) })}
            />
            <button
              type="button"
              className="danger"
              disabled={items.length === 1}
              onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
            >
              <X size={16} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => setItems((current) => [...current, { productId: '', quantity: 1, unitPrice: 0 }])}
        >
          Add item
        </button>
        <div className="form-actions">
          <Link to="/requests" className="secondary button">
            Cancel
          </Link>
          <button>Create draft</button>
        </div>
      </form>
    </>
  );
}

function RequestDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const state = useApiResource<PurchaseRequest>(`/purchase-requests/${id}`);
  async function action(path: string, body?: object) {
    setMessage('');
    try {
      await api(`/purchase-requests/${id}/${path}`, {
        method: 'PATCH',
        body: body ? JSON.stringify(body) : undefined,
      });
      setMessage('Request updated successfully.');
      state.reload();
    } catch (reason) {
      setMessage((reason as Error).message);
    }
  }
  if (state.loading) return <Loading />;
  if (!state.data) return <Feedback error={state.error} />;
  const request = state.data;
  return (
    <>
      <PageHeader title={request.code} subtitle={request.title} action={<Status value={request.status} />} />
      <Feedback error={state.error} success={message} />
      <div className="detail-grid">
        <section className="panel">
          <dl>
            <div>
              <dt>Department</dt>
              <dd>{request.department}</dd>
            </div>
            <div>
              <dt>Requester</dt>
              <dd>{request.requester.name}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{money.format(Number(request.totalAmount))}</dd>
            </div>
          </dl>
          <h2>Justification</h2>
          <p>{request.justification}</p>
          <h2>Items</h2>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th>Unit price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {request.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.product.name}</td>
                  <td>{Number(item.quantity)}</td>
                  <td>{money.format(Number(item.unitPrice))}</td>
                  <td>{money.format(Number(item.unitPrice) * Number(item.quantity))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="form-actions">
            {request.status === 'DRAFT' && request.requester.id === user?.id && (
              <button onClick={() => void action('submit')}>Submit for approval</button>
            )}
            {request.status === 'SUBMITTED' && user?.role !== 'USER' && (
              <>
                <button onClick={() => void action('decision', { approved: true })}>Approve</button>
                <button
                  className="danger"
                  onClick={() => {
                    const reason = prompt('Rejection reason');
                    if (reason) void action('decision', { approved: false, reason });
                  }}
                >
                  Reject
                </button>
              </>
            )}
          </div>
        </section>
        <section className="panel">
          <h2>Request history</h2>
          <div className="timeline">
            {request.audit?.map((log) => (
              <div key={log.id}>
                <strong>{log.action.replaceAll('_', ' ')}</strong>
                <span>{log.actor.name}</span>
                <small>{date.format(new Date(log.createdAt))}</small>
                {log.metadata?.reason && <p>{log.metadata.reason}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function AuditPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const state = useApiResource<Page<AuditLog>>(
    `/audit?page=${page}&limit=15&search=${encodeURIComponent(search)}`,
  );
  return (
    <>
      <PageHeader title="Audit trail" subtitle="Accountable system activity" />
      <div className="toolbar">
        <SearchBar
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Search action or entity…"
        />
      </div>
      <Feedback error={state.error} />
      {state.loading ? (
        <Loading />
      ) : (
        state.data && (
          <section className="panel">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                </tr>
              </thead>
              <tbody>
                {state.data.data.map((log) => (
                  <tr key={log.id}>
                    <td>{date.format(new Date(log.createdAt))}</td>
                    <td>{log.actor.name}</td>
                    <td>{log.action.replaceAll('_', ' ')}</td>
                    <td>{log.entity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!state.data.data.length && <Empty text="No audit events found." />}
            <Pager meta={state.data.meta} onPage={setPage} />
          </section>
        )
      )}
    </>
  );
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) close();
      }}
    >
      <section className="modal">
        <header>
          <h2>{title}</h2>
          <button className="icon-button" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="suppliers" element={<SuppliersPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="requests/new" element={<NewRequestPage />} />
        <Route path="requests/:id" element={<RequestDetailPage />} />
        <Route path="audit" element={<AuditPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
