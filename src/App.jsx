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
            placeholder="Ej. Colonia del Sacramento"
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

