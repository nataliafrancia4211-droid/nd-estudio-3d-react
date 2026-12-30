import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "./features/auth/AuthContext";
import { useCart } from "./features/cart/CartContext";
import {
  createOrderWithStockCheck,
  getProductById,
  subscribeProducts,
} from "./services/firestoreService";

const FALLBACK_IMAGES_BY_PRICE = {
  1450: "/img/equipamiento-tactico.jpg",
  980: "/img/maceta-perezoso.jpg",
  1100: "/img/soporte-gym.jpg",
  1650: "/img/soporte-vino.jpg",
  2100: "/img/lampara-linterna.jpg",
  2400: "/img/lampara-dragon.jpg",
  1950: "/img/lamparas-creativas.jpg",
  2800: "/img/figuras-personalizadas.jpg",
};

const FALLBACK_META_BY_PRICE = {
  1450: {
    name: "Accesorios y Fundas Equipamiento Táctico",
    description: "Accesorios de cinto y fundas de alta resistencia impresos en 3D.",
    category: "Equipamiento Táctico",
  },
  1100: {
    name: "Soporte Multiuso para Gimnasio 3D",
    description: "Organizador compacto para rack: sostiene botella y accesorios.",
    category: "Accesorios Desk",
  },
  980: {
    name: "Maceta Temática Perezoso",
    description: "Maceta decorativa para suculentas e interiores con acabado 3D.",
    category: "Decoración",
  },
  1650: {
    name: "Soporte para Vino de Viñedo",
    description: "Soporte impreso en 3D para botella y copas.",
    category: "Accesorios Desk",
  },
};

function normalizeCategory(value) {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function getProductMeta(product) {
  const priceKey = Number(product?.price);
  const fallback = FALLBACK_META_BY_PRICE[priceKey] || {};
  const rawName = (product?.name || "").trim();
  const rawDesc = (product?.description || "").trim();
  const rawCategory = (product?.category || "").trim();

  const name =
    rawName && rawName.toLowerCase() !== "pieza personalizada"
      ? rawName
      : fallback.name || "Pieza personalizada";

  const description =
    rawDesc && !rawDesc.startsWith("Impresión 3D bajo pedido en N&D Estudio 3D")
      ? rawDesc
      : fallback.description || "Impresión 3D bajo pedido en N&D Estudio 3D.";

  const category = rawCategory || fallback.category || "";

  return { name, description, category };
}

function getProductImageSrc(product) {
  const raw = (product?.image || "").trim();
  if (raw && raw !== "/img/logo.jpg") return raw;
  const priceKey = Number(product?.price);
  if (FALLBACK_IMAGES_BY_PRICE[priceKey]) {
    return FALLBACK_IMAGES_BY_PRICE[priceKey];
  }
  return "/img/logo.jpg";
}

function handleImageFallback(e, product) {
  const img = e.currentTarget;
  const step = Number(img.dataset.fallbackStep || "0");
  const priceKey = Number(product?.price);
  const mapped = FALLBACK_IMAGES_BY_PRICE[priceKey];

  if (step === 0 && mapped && img.getAttribute("src") !== mapped) {
    img.dataset.fallbackStep = "1";
    img.src = mapped;
    return;
  }
  if (step <= 1 && img.getAttribute("src") !== "/img/logo.jpg") {
    img.dataset.fallbackStep = "2";
    img.src = "/img/logo.jpg";
  }
}

function Navbar({ categories }) {
  const { user, logout } = useAuth();
  const { totalQuantity } = useCart();
  const navigate = useNavigate();
  const { categoryId } = useParams();

  const currentCategory = categoryId ? decodeURIComponent(categoryId) : "";

  const handleCategoryChange = (e) => {
    const value = e.target.value;
    if (!value) {
      navigate("/");
    } else {
      navigate(`/category/${encodeURIComponent(value)}`);
    }
  };

  return (
    <header className="navbar navbar-expand-lg navbar-dark bg-black border-bottom border-secondary sticky-top px-3">
      <div className="container">
        <Link className="navbar-brand d-flex align-items-center gap-2" to="/">
          <img
            src="/img/logo.jpg"
            alt="N&D Estudio 3D Logo"
            height="48"
            className="rounded"
          />
          <span className="fw-bold text-uppercase" translate="no">
            N&D Estudio 3D
          </span>
        </Link>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <Link className="btn btn-sm btn-outline-light" to="/">
            Catálogo
          </Link>

          <select
            id="category-filter"
            name="categoryFilter"
            aria-label="Filtrar por categoría"
            className="form-select form-select-sm bg-dark text-light border-secondary"
            style={{ width: "auto", minWidth: 165 }}
            value={currentCategory}
            onChange={handleCategoryChange}
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <Link
            className="btn btn-sm btn-outline-warning position-relative fw-bold"
            to="/cart"
          >
            Carrito
            <span className="badge rounded-pill bg-danger ms-1">{totalQuantity}</span>
          </Link>

          {user ? (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={logout}
            >
              Salir
            </button>
          ) : (
            <Link className="btn btn-sm btn-warning fw-bold text-dark" to="/login">
              Ingresar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function CatalogView() {
  const { categoryId } = useParams();
  const { addItem } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    const unsubscribe = subscribeProducts(
      "",
      (items) => {
        setProducts(items);
        setLoading(false);
      },
      () => {
        setError("No se pudieron cargar los productos desde Firestore.");
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const decodedCategory = categoryId ? decodeURIComponent(categoryId) : "";
  const normalizedTarget = normalizeCategory(decodedCategory);

  const filtered = useMemo(
    () =>
      products.filter((item) => {
        const meta = getProductMeta(item);
        const matchesCategory =
          !normalizedTarget || normalizeCategory(meta.category) === normalizedTarget;
        const matchesSearch = meta.name
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesCategory && matchesSearch;
      }),
    [products, normalizedTarget, search]
  );

  return (
    <main className="container my-5">
      <section className="hero-section text-center py-4 rounded mb-4">
        <h1 className="display-6 fw-bold text-warning">CREANDO POSIBILIDADES</h1>
        <p className="text-secondary mb-0">
          Colonia del Sacramento · Impresión 3D personalizada
        </p>
      </section>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h2 className="h4 fw-bold mb-0">
          {decodedCategory ? `Categoría: ${decodedCategory}` : "Nuestros Productos"}
        </h2>
        <input
          id="catalog-search"
          name="search"
          type="search"
          className="form-control bg-dark text-light border-secondary"
          style={{ maxWidth: 280 }}
          placeholder="Buscar pieza..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && <p className="text-secondary">Cargando catálogo...</p>}
      {error && <div className="alert alert-danger">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="alert alert-secondary text-dark">
          No hay productos para mostrar en esta vista. <Link to="/">Ver todo el catálogo</Link>
        </div>
      )}

      {!loading && !error && (
        <div className="row g-4">
          {filtered.map((product) => {
            const stock = Number(product.stock ?? 0);
            const imgSrc = getProductImageSrc(product);
            const meta = getProductMeta(product);
            return (
              <div key={product.id} className="col-12 col-md-6 col-lg-4">
                <div className="card card-product h-100">
                  <div className="card-img-container">
                    <img
                      src={imgSrc}
                      alt={meta.name}
                      className="card-img-top"
                      onError={(e) => handleImageFallback(e, product)}
                    />
                  </div>
                  <div className="card-body d-flex flex-column justify-content-between">
                    <div>
                      {meta.category && (
                        <span className="badge bg-warning text-dark mb-2">
                          {meta.category}
                        </span>
                      )}
                      <h5 className="card-title fw-bold">{meta.name}</h5>
                      <p className="card-text small">{meta.description}</p>
                    </div>
                    <div className="mt-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fs-5 fw-bold text-warning">${product.price}</span>
                        <small className="text-secondary">Stock: {stock}</small>
                      </div>
                      <div className="d-flex gap-2">
                        <Link
                          className="btn btn-outline-light btn-sm w-50"
                          to={`/item/${product.id}`}
                        >
                          Detalle
                        </Link>
                        <button
                          type="button"
                          className="btn btn-warning btn-sm w-50 fw-bold text-dark"
                          disabled={stock <= 0}
                          onClick={() => addItem({ ...product, name: meta.name }, 1)}
                        >
                          {stock > 0 ? "Agregar" : "Sin stock"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}

function ItemDetailView() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setQty(1);
    getProductById(id)
      .then((data) => {
        if (active) setProduct(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <main className="container my-5 text-secondary">Cargando detalle...</main>;
  }
  if (!product) {
    return (
      <main className="container my-5 alert alert-warning">
        Producto no encontrado.
      </main>
    );
  }

  const maxStock = Number(product.stock ?? 0);
  const imgSrc = getProductImageSrc(product);
  const meta = getProductMeta(product);

  return (
    <main className="container my-5">
      <div className="row g-4 align-items-center">
        <div className="col-md-6">
          <div className="card-img-container rounded border border-secondary">
            <img
              src={imgSrc}
              alt={meta.name}
              className="card-img-top"
              onError={(e) => handleImageFallback(e, product)}
            />
          </div>
        </div>
        <div className="col-md-6">
          {meta.category && (
            <span className="badge bg-warning text-dark mb-2">{meta.category}</span>
          )}
          <h1 className="h2 fw-bold">{meta.name}</h1>
          <p className="text-secondary">{meta.description}</p>
          <p className="fs-3 fw-bold text-warning">${product.price}</p>
          <p className="small text-secondary">Disponibles: {maxStock}</p>

          <div className="d-flex align-items-center gap-2 mb-3">
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
            >
              -
            </button>
            <span className="fw-bold px-2">{qty}</span>
            <button
              type="button"
              className="btn btn-outline-light"
              onClick={() => setQty((q) => Math.min(Math.max(1, maxStock), q + 1))}
            >
              +
            </button>
          </div>

          <button
            type="button"
            className="btn btn-warning fw-bold text-dark"
            disabled={maxStock <= 0}
            onClick={() => addItem({ ...product, name: meta.name }, qty)}
          >
            Agregar {qty} al carrito
          </button>
        </div>
      </div>
    </main>
  );
}

function CartView() {
  const { cart, removeItem, clearCart, totalPrice } = useCart();

  return (
    <main className="container my-5">
      <h1 className="h3 fw-bold mb-4">Tu Carrito</h1>
      {cart.length === 0 ? (
        <div className="alert alert-secondary text-dark">
          El carrito está vacío. <Link to="/">Volver al catálogo</Link>
        </div>
      ) : (
        <>
          <div className="list-group mb-4">
            {cart.map((item) => (
              <div
                key={item.id}
                className="list-group-item bg-dark text-light border-secondary d-flex justify-content-between align-items-center"
              >
                <div>
                  <strong>{item.name}</strong>
                  <div className="small text-secondary">
                    ${item.price} x {item.quantity}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => removeItem(item.id)}
                >
                  Quitar
                </button>
              </div>
            ))}
          </div>

          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <h2 className="h4 text-warning mb-0">Total: ${totalPrice}</h2>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-outline-secondary" onClick={clearCart}>
                Vaciar
              </button>
              <Link className="btn btn-warning fw-bold text-dark" to="/checkout">
                Ir al checkout
              </Link>
            </div>
          </div>
        </>
      )}
    </main>
  );
}

function AuthView({ mode }) {
  const { login, register, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearAuthError();
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(email, password);
      } else {
        await login(email, password);
      }
      navigate("/checkout");
    } catch {
      // Error ya mostrado en authError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container my-5" style={{ maxWidth: 420 }}>
      <h1 className="h3 fw-bold mb-3">{isRegister ? "Crear cuenta" : "Iniciar sesión"}</h1>
      {authError && <div className="alert alert-danger">{authError}</div>}

      <form onSubmit={handleSubmit} className="d-grid gap-3">
        <div>
          <label htmlFor="auth-email" className="form-label small text-light mb-1">
            Correo electrónico
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="form-control bg-dark text-light border-secondary"
            placeholder="correo@ejemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="auth-password" className="form-label small text-light mb-1">
            Contraseña
          </label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={6}
            className="form-control bg-dark text-light border-secondary"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" disabled={submitting} className="btn btn-warning fw-bold text-dark">
          {submitting ? "Procesando..." : isRegister ? "Registrarme" : "Entrar"}
        </button>
      </form>

      <p className="small text-secondary mt-3">
        {isRegister ? "¿Ya tenés cuenta? " : "¿No tenés cuenta? "}
        <Link to={isRegister ? "/login" : "/register"}>
          {isRegister ? "Iniciá sesión" : "Registrate"}
        </Link>
      </p>
    </main>
  );
}

function CheckoutView() {
  const { user } = useAuth();
  const { cart, totalPrice, clearCart } = useCart();
  const [buyer, setBuyer] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
  });
  const [orderId, setOrderId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <main className="container my-5 text-center">
        <h1 className="h3 fw-bold mb-2">Iniciá sesión para finalizar</h1>
        <p className="text-secondary">Tu carrito se mantiene guardado mientras ingresás.</p>
        <Link className="btn btn-warning fw-bold text-dark" to="/login">
          Ir a Login
        </Link>
      </main>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const id = await createOrderWithStockCheck({
        buyer,
        user,
        items: cart,
        total: totalPrice,
      });
      setOrderId(id);
      clearCart();
    } catch (err) {
      setError(err.message || "No se pudo confirmar la orden.");
    } finally {
      setSubmitting(false);
    }
  };

  if (orderId) {
    return (
      <main className="container my-5">
        <div className="alert alert-success">
          <h1 className="h4 fw-bold">¡Pedido generado!</h1>
          <p className="mb-2">
            Código de orden en Firestore: <strong>{orderId}</strong>
          </p>
          <Link className="btn btn-dark btn-sm" to="/">
            Volver al catálogo
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container my-5" style={{ maxWidth: 540 }}>
      <h1 className="h3 fw-bold mb-3">Checkout</h1>
      <p className="small text-secondary mb-3">
        Completá tus datos para coordinar la entrega con N&amp;D Estudio 3D.
      </p>
      {error && <div className="alert alert-danger">{error}</div>}
      <form onSubmit={handleSubmit} className="d-grid gap-3">
        <div>
          <label htmlFor="checkout-name" className="form-label small text-light mb-1">
            Nombre y apellido
          </label>
          <input
            id="checkout-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            className="form-control bg-dark text-light border-secondary"
            placeholder="Ej. Natalia Francia"
            value={buyer.name}
            onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="checkout-phone" className="form-label small text-light mb-1">
            Teléfono / WhatsApp
          </label>
          <input
            id="checkout-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            className="form-control bg-dark text-light border-secondary"
            placeholder="Ej. 091 743 993"
            value={buyer.phone}
            onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="checkout-address" className="form-label small text-light mb-1">
            Dirección de entrega
          </label>
          <input
            id="checkout-address"
            name="address"
            type="text"
            autoComplete="street-address"
            required
            className="form-control bg-dark text-light border-secondary"
            placeholder="Calle, número y referencia"
            value={buyer.address}
            onChange={(e) => setBuyer({ ...buyer, address: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="checkout-city" className="form-label small text-light mb-1">
            Ciudad / Localidad
          </label>
          <input
            id="checkout-city"
            name="city"
            type="text"
            autoComplete="address-level2"
            required
            className="form-control bg-dark text-light border-secondary"
            placeholder="Ej. Montevideo, Colonia del Sacramento..."
            value={buyer.city}
            onChange={(e) => setBuyer({ ...buyer, city: e.target.value })}
          />
        </div>
        <button
          type="submit"
          disabled={submitting || cart.length === 0}
          className="btn btn-warning fw-bold text-dark"
        >
          {submitting ? "Confirmando..." : `Confirmar compra ($${totalPrice})`}
        </button>
      </form>
    </main>
  );
}

function LayoutWithNav({ categories, children }) {
  return (
    <div className="min-vh-100 d-flex flex-column">
      <Navbar categories={categories} />
      <div className="flex-grow-1">{children}</div>
      <footer className="bg-black text-secondary text-center py-3 border-top border-secondary small">
        © 2026 N&D Estudio 3D · Colonia del Sacramento, Uruguay
      </footer>
    </div>
  );
}

export default function App() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeProducts("", (items) => {
      const byNormalized = new Map();
      for (const item of items) {
        const { category } = getProductMeta(item);
        if (!category) continue;
        const key = normalizeCategory(category);
        if (!byNormalized.has(key)) {
          byNormalized.set(key, category);
        }
      }
      const uniqueCats = Array.from(byNormalized.values()).sort((a, b) =>
        a.localeCompare(b, "es")
      );
      setCategories(uniqueCats);
    });
    return () => unsubscribe();
  }, []);

  return (
    <Routes>
      <Route
        path="/"
        element={
          <LayoutWithNav categories={categories}>
            <CatalogView />
          </LayoutWithNav>
        }
      />
      <Route
        path="/category/:categoryId"
        element={
          <LayoutWithNav categories={categories}>
            <CatalogView />
          </LayoutWithNav>
        }
      />
      <Route
        path="/item/:id"
        element={
          <LayoutWithNav categories={categories}>
            <ItemDetailView />
          </LayoutWithNav>
        }
      />
      <Route
        path="/cart"
        element={
          <LayoutWithNav categories={categories}>
            <CartView />
          </LayoutWithNav>
        }
      />
      <Route
        path="/login"
        element={
          <LayoutWithNav categories={categories}>
            <AuthView mode="login" />
          </LayoutWithNav>
        }
      />
      <Route
        path="/register"
        element={
          <LayoutWithNav categories={categories}>
            <AuthView mode="register" />
          </LayoutWithNav>
        }
      />
      <Route
        path="/checkout"
        element={
          <LayoutWithNav categories={categories}>
            <CheckoutView />
          </LayoutWithNav>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
