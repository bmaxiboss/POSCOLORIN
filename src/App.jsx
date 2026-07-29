import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  ShoppingCart, Package, History, Plus, Minus, Trash2, Search,
  X, Check, AlertTriangle, Store, ChevronRight, ChevronLeft, TrendingUp, Loader2,
  ScanLine, Grid3x3, Banknote, CreditCard, Split, BarChart3, Wallet
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";

const CATEGORIES = ["Abarrotes", "Lácteos", "Bebidas", "Botanas", "Limpieza", "Panadería", "Otros"];

const SEED_PRODUCTS = [
  { id: "p1", name: "Leche entera 1L", category: "Lácteos", price: 24, stock: 18, unit: "pza", barcode: "7501000100016" },
  { id: "p2", name: "Huevo blanco (kg)", category: "Abarrotes", price: 42, stock: 12, unit: "kg", barcode: "7501000100023" },
  { id: "p3", name: "Refresco de cola 600ml", category: "Bebidas", price: 18, stock: 30, unit: "pza", barcode: "7501000100030" },
  { id: "p4", name: "Frijol negro 907g", category: "Abarrotes", price: 32, stock: 9, unit: "pza", barcode: "7501000100047" },
  { id: "p5", name: "Papas fritas 45g", category: "Botanas", price: 15, stock: 24, unit: "pza", barcode: "7501000100054" },
  { id: "p6", name: "Jabón de lavandería", category: "Limpieza", price: 28, stock: 5, unit: "pza", barcode: "7501000100061" },
  { id: "p7", name: "Bolillo", category: "Panadería", price: 3, stock: 40, unit: "pza", barcode: "7501000100078" },
  { id: "p8", name: "Agua purificada 1.5L", category: "Bebidas", price: 14, stock: 22, unit: "pza", barcode: "7501000100085" },
  { id: "p9", name: "Arroz 1kg", category: "Abarrotes", price: 26, stock: 3, unit: "pza", barcode: "7501000100092" },
  { id: "p10", name: "Cloro 950ml", category: "Limpieza", price: 19, stock: 11, unit: "pza", barcode: "7501000100108" },
];

const money = (n) => `$${Number(n).toFixed(2)}`;
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- Date helpers ----------
function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}
function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}
function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
function endOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}
function daysInMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function getRange(periodType, offset) {
  if (periodType === "semana") {
    const base = addDays(new Date(), offset * 7);
    const start = startOfWeek(base);
    const end = addDays(start, 6);
    end.setHours(23, 59, 59, 999);
    const label = `${start.toLocaleDateString("es-MX", { day: "2-digit", month: "short" })} – ${end.toLocaleDateString("es-MX", { day: "2-digit", month: "short" })}`;
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      return { key: d.toDateString(), label: d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", "") };
    });
    return { start, end, label, buckets };
  }
  const base = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1);
  const start = startOfMonth(base);
  const end = endOfMonth(base);
  const label = base.toLocaleDateString("es-MX", { month: "long", year: "numeric" });
  const n = daysInMonth(base);
  const buckets = Array.from({ length: n }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth(), i + 1);
    return { key: d.toDateString(), label: String(i + 1) };
  });
  return { start, end, label, buckets };
}

// ---------- Firestore-backed storage ----------
// Data lives in two documents: abarrotes/products and abarrotes/sales.
// onSnapshot keeps every device (celular, compu, etc.) in vivo sincronizado.
function useStorage() {
  const [ready, setReady] = useState(false);
  const [productsReady, setProductsReady] = useState(false);
  const [salesReady, setSalesReady] = useState(false);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const productsRef = doc(db, "abarrotes", "products");
    const salesRef = doc(db, "abarrotes", "sales");

    const unsubProducts = onSnapshot(
      productsRef,
      async (snap) => {
        if (snap.exists()) {
          setProducts(snap.data().items || []);
        } else {
          await setDoc(productsRef, { items: SEED_PRODUCTS });
          setProducts(SEED_PRODUCTS);
        }
        setProductsReady(true);
      },
      () => setError("No se pudo conectar con Firebase (productos). Revisa tu configuración.")
    );

    const unsubSales = onSnapshot(
      salesRef,
      (snap) => {
        setSales(snap.exists() ? snap.data().items || [] : []);
        setSalesReady(true);
      },
      () => setError("No se pudo conectar con Firebase (ventas). Revisa tu configuración.")
    );

    return () => {
      unsubProducts();
      unsubSales();
    };
  }, []);

  useEffect(() => {
    if (productsReady && salesReady) setReady(true);
  }, [productsReady, salesReady]);

  const saveProducts = async (next) => {
    setProducts(next);
    try {
      await setDoc(doc(db, "abarrotes", "products"), { items: next });
    } catch {
      setError("No se pudo guardar el inventario en la nube.");
    }
  };

  const saveSales = async (next) => {
    setSales(next);
    try {
      await setDoc(doc(db, "abarrotes", "sales"), { items: next });
    } catch {
      setError("No se pudo guardar la venta en la nube.");
    }
  };

  return { ready, products, sales, saveProducts, saveSales, error, setError };
}

// ---------- Design tokens ----------
const TEAL = "#1B4B43";
const TEAL_DARK = "#123832";
const MUSTARD = "#E3A72E";
const CHILE = "#C4432B";
const BG = "#EFEAD9";
const CARD = "#FBF8EF";
const INK = "#24231D";
const INK_SOFT = "#6B6656";

export default function AbarrotesApp() {
  const { ready, products, sales, saveProducts, saveSales, error, setError } = useStorage();
  const [tab, setTab] = useState("pos");
  const [posMode, setPosMode] = useState("escanear");
  const [cart, setCart] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todos");
  const [showCart, setShowCart] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 2200);
      return () => clearTimeout(t);
    }
  }, [toast]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesQuery = p.name.toLowerCase().includes(query.toLowerCase());
      const matchesCat = category === "Todos" || p.category === category;
      return matchesQuery && matchesCat;
    });
  }, [products, query, category]);

  const cartTotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  const addToCart = (product) => {
    if (product.stock <= 0) return false;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, qty: 1 }];
    });
    return true;
  };

  const scanBarcode = (code) => {
    const clean = code.trim();
    if (!clean) return;
    const product = products.find((p) => p.barcode === clean);
    if (!product) {
      setToast(`Código no encontrado: ${clean}`);
      return;
    }
    if (product.stock <= 0) {
      setToast(`${product.name} está agotado`);
      return;
    }
    addToCart(product);
    setToast(`Agregado: ${product.name}`);
  };

  const changeQty = (id, delta) => {
    const product = products.find((p) => p.id === id);
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== id) return i;
          const nextQty = i.qty + delta;
          if (product && nextQty > product.stock) return i;
          return { ...i, qty: nextQty };
        })
        .filter((i) => i.qty > 0)
    );
  };

  const removeFromCart = (id) => setCart((prev) => prev.filter((i) => i.id !== id));

  const checkout = async (payment) => {
    if (cart.length === 0) return;
    const nextProducts = products.map((p) => {
      const item = cart.find((i) => i.id === p.id);
      return item ? { ...p, stock: p.stock - item.qty } : p;
    });
    const sale = {
      id: uid(),
      date: new Date().toISOString(),
      items: cart,
      total: cartTotal,
      payment,
    };
    await saveProducts(nextProducts);
    await saveSales([sale, ...sales]);
    setCart([]);
    setShowPayment(false);
    setShowCart(false);
    const methodLabel = payment.method === "efectivo" ? "Efectivo" : payment.method === "tarjeta" ? "Tarjeta" : "Mixto";
    setToast(`Venta cobrada · ${methodLabel}`);
  };

  const upsertProduct = async (product) => {
    const exists = products.some((p) => p.id === product.id);
    const next = exists
      ? products.map((p) => (p.id === product.id ? product : p))
      : [...products, product];
    await saveProducts(next);
    setEditingProduct(null);
    setShowNewProduct(false);
    setToast(exists ? "Producto actualizado" : "Producto agregado");
  };

  const deleteProduct = async (id) => {
    await saveProducts(products.filter((p) => p.id !== id));
    setEditingProduct(null);
    setToast("Producto eliminado");
  };

  const lowStockCount = products.filter((p) => p.stock <= 5).length;

  const todayStr = new Date().toDateString();
  const todaysSales = sales.filter((s) => new Date(s.date).toDateString() === todayStr);
  const todaysRevenue = todaysSales.reduce((sum, s) => sum + s.total, 0);

  if (!ready) {
    return (
      <div style={{ background: BG }} className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" style={{ color: TEAL }} size={32} />
      </div>
    );
  }

  return (
    <div style={{ background: BG, color: INK }} className="min-h-screen pb-24">
      <Header lowStockCount={lowStockCount} onBell={() => setTab("inventario")} />

      <nav className="sticky top-0 z-20 flex" style={{ background: TEAL }}>
        {[
          { id: "pos", label: "Vender", icon: ShoppingCart },
          { id: "inventario", label: "Inventario", icon: Package },
          { id: "historial", label: "Historial", icon: History },
          { id: "reportes", label: "Reportes", icon: BarChart3 },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="flex-1 flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition-colors"
            style={{
              color: tab === t.id ? MUSTARD : "#EFE7D2",
              borderBottom: tab === t.id ? `3px solid ${MUSTARD}` : "3px solid transparent",
            }}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg text-sm flex items-center gap-2" style={{ background: "#FBE4DF", color: CHILE }}>
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {tab === "pos" && (
        <PosView
          posMode={posMode}
          setPosMode={setPosMode}
          products={filteredProducts}
          query={query}
          setQuery={setQuery}
          category={category}
          setCategory={setCategory}
          addToCart={addToCart}
          scanBarcode={scanBarcode}
          cart={cart}
          cartCount={cartCount}
          cartTotal={cartTotal}
          onOpenCart={() => setShowCart(true)}
          onChangeQty={changeQty}
          onRemove={removeFromCart}
        />
      )}

      {tab === "inventario" && (
        <InventarioView products={products} onEdit={setEditingProduct} onNew={() => setShowNewProduct(true)} />
      )}

      {tab === "historial" && (
        <HistorialView sales={sales} todaysRevenue={todaysRevenue} todaysCount={todaysSales.length} />
      )}

      {tab === "reportes" && <ReportesView sales={sales} products={products} />}

      {showCart && (
        <CartSheet
          cart={cart}
          total={cartTotal}
          onClose={() => setShowCart(false)}
          onChangeQty={changeQty}
          onRemove={removeFromCart}
          onProceed={() => {
            setShowCart(false);
            setShowPayment(true);
          }}
        />
      )}

      {showPayment && (
        <PaymentModal
          total={cartTotal}
          onCancel={() => {
            setShowPayment(false);
            setShowCart(true);
          }}
          onConfirm={checkout}
        />
      )}

      {(editingProduct || showNewProduct) && (
        <ProductEditor
          product={editingProduct}
          onCancel={() => {
            setEditingProduct(null);
            setShowNewProduct(false);
          }}
          onSave={upsertProduct}
          onDelete={editingProduct ? () => deleteProduct(editingProduct.id) : null}
        />
      )}

      {toast && <Toast message={toast} />}
    </div>
  );
}

function Header({ lowStockCount, onBell }) {
  return (
    <header className="px-5 pt-6 pb-4 flex items-center justify-between" style={{ background: TEAL }}>
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: MUSTARD }}>
          <Store size={22} color={TEAL_DARK} />
        </div>
        <div>
          <h1 className="font-display text-lg leading-none" style={{ color: "#FBF8EF", letterSpacing: "0.5px" }}>
            LA ESQUINA
          </h1>
          <p className="text-xs mt-1" style={{ color: "#C9D6C9" }}>Ventas e inventario</p>
        </div>
      </div>
      {lowStockCount > 0 && (
        <button
          onClick={onBell}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: CHILE, color: "#FBF8EF" }}
        >
          <AlertTriangle size={13} />
          {lowStockCount}
        </button>
      )}
    </header>
  );
}

// ---------- POS (Vender) ----------
function PosView({
  posMode, setPosMode, products, query, setQuery, category, setCategory,
  addToCart, scanBarcode, cart, cartCount, cartTotal, onOpenCart, onChangeQty, onRemove,
}) {
  return (
    <div className="px-4 pt-4">
      <div className="flex rounded-xl p-1 mb-4" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
        <button
          onClick={() => setPosMode("escanear")}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold"
          style={{ background: posMode === "escanear" ? TEAL : "transparent", color: posMode === "escanear" ? "#FBF8EF" : INK_SOFT }}
        >
          <ScanLine size={15} /> Escanear
        </button>
        <button
          onClick={() => setPosMode("catalogo")}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold"
          style={{ background: posMode === "catalogo" ? TEAL : "transparent", color: posMode === "catalogo" ? "#FBF8EF" : INK_SOFT }}
        >
          <Grid3x3 size={15} /> Catálogo
        </button>
      </div>

      {posMode === "escanear" ? (
        <ScanMode scanBarcode={scanBarcode} cart={cart} onChangeQty={onChangeQty} onRemove={onRemove} />
      ) : (
        <CatalogMode products={products} query={query} setQuery={setQuery} category={category} setCategory={setCategory} addToCart={addToCart} />
      )}

      {cartCount > 0 && (
        <button
          onClick={onOpenCart}
          className="fixed bottom-5 left-4 right-4 rounded-2xl py-4 px-5 flex items-center justify-between shadow-lg z-30"
          style={{ background: CHILE, color: "#FBF8EF" }}
        >
          <span className="flex items-center gap-2 font-semibold text-sm">
            <ShoppingCart size={18} />
            {cartCount} {cartCount === 1 ? "artículo" : "artículos"}
          </span>
          <span className="font-mono font-bold">{money(cartTotal)}</span>
        </button>
      )}
    </div>
  );
}

function ScanMode({ scanBarcode, cart, onChangeQty, onRemove }) {
  const [value, setValue] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      scanBarcode(value);
      setValue("");
    }
  };

  return (
    <div>
      <div className="rounded-2xl p-4 mb-4 flex items-center gap-3" style={{ background: TEAL, border: `2px solid ${MUSTARD}` }}>
        <ScanLine size={22} style={{ color: MUSTARD }} />
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => setTimeout(() => inputRef.current?.focus(), 150)}
          autoFocus
          placeholder="Escanea un código o escríbelo aquí"
          className="flex-1 bg-transparent outline-none font-mono text-sm"
          style={{ color: "#FBF8EF" }}
        />
      </div>
      <p className="text-xs mb-3 px-1" style={{ color: INK_SOFT }}>
        Apunta el lector a este campo — cada código se agrega solo al carrito. También puedes teclear el código y presionar Enter.
      </p>

      <div className="rounded-2xl p-4 font-mono text-sm" style={{ background: "#FFFDF7", border: "1px dashed #C9C2A6" }}>
        {cart.length === 0 ? (
          <p className="text-center py-8" style={{ color: INK_SOFT }}>El carrito está vacío</p>
        ) : (
          cart.map((i) => (
            <div key={i.id} className="flex items-center justify-between py-2 border-b" style={{ borderColor: "#EDE7D3" }}>
              <div className="flex-1 pr-2">
                <p className="leading-tight">{i.name}</p>
                <p style={{ color: INK_SOFT, fontSize: "11px" }}>{money(i.price)} c/u</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => onChangeQty(i.id, -1)} className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: BG }}>
                  <Minus size={12} />
                </button>
                <span className="w-4 text-center">{i.qty}</span>
                <button onClick={() => onChangeQty(i.id, 1)} className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: BG }}>
                  <Plus size={12} />
                </button>
                <span className="w-16 text-right font-semibold">{money(i.price * i.qty)}</span>
                <button onClick={() => onRemove(i.id)}>
                  <Trash2 size={14} style={{ color: CHILE }} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CatalogMode({ products, query, setQuery, category, setCategory, addToCart }) {
  return (
    <div>
      <div className="relative mb-3">
        <Search size={16} style={{ color: INK_SOFT }} className="absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar producto..."
          className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none"
          style={{ background: CARD, border: "1px solid #E3DCC4", color: INK }}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-3 -mx-4 px-4" style={{ scrollbarWidth: "none" }}>
        {["Todos", ...CATEGORIES].map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold flex-shrink-0"
            style={{
              background: category === c ? TEAL : CARD,
              color: category === c ? "#FBF8EF" : INK_SOFT,
              border: `1px solid ${category === c ? TEAL : "#E3DCC4"}`,
            }}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 mt-1">
        {products.map((p) => (
          <button
            key={p.id}
            onClick={() => addToCart(p)}
            disabled={p.stock <= 0}
            className="text-left rounded-2xl p-3 flex flex-col gap-2 transition-transform active:scale-95"
            style={{ background: CARD, border: "1px solid #E3DCC4", opacity: p.stock <= 0 ? 0.45 : 1 }}
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: BG, color: INK_SOFT }}>
                {p.category}
              </span>
              {p.stock <= 5 && p.stock > 0 && <AlertTriangle size={13} style={{ color: MUSTARD }} />}
            </div>
            <p className="text-sm font-semibold leading-snug" style={{ color: INK }}>{p.name}</p>
            <div className="flex items-end justify-between mt-auto">
              <span className="font-mono text-base font-semibold" style={{ color: TEAL }}>{money(p.price)}</span>
              <span className="text-xs" style={{ color: INK_SOFT }}>{p.stock <= 0 ? "Agotado" : `${p.stock} ${p.unit}`}</span>
            </div>
          </button>
        ))}
        {products.length === 0 && (
          <p className="col-span-2 text-center text-sm py-10" style={{ color: INK_SOFT }}>No hay productos que coincidan.</p>
        )}
      </div>
    </div>
  );
}

// ---------- Cart & Payment ----------
function CartSheet({ cart, total, onClose, onChangeQty, onRemove, onProceed }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" style={{ background: "rgba(18,17,12,0.5)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl flex flex-col" style={{ background: CARD, maxHeight: "85vh" }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="font-display text-base" style={{ color: TEAL }}>TU CUENTA</h2>
          <button onClick={onClose}><X size={20} style={{ color: INK_SOFT }} /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          <div className="rounded-2xl p-4 font-mono text-sm" style={{ background: "#FFFDF7", border: "1px dashed #C9C2A6" }}>
            {cart.length === 0 ? (
              <p className="text-center py-6" style={{ color: INK_SOFT }}>Sin artículos</p>
            ) : (
              cart.map((i) => (
                <div key={i.id} className="flex items-center justify-between py-2 border-b" style={{ borderColor: "#EDE7D3" }}>
                  <div className="flex-1 pr-2">
                    <p className="leading-tight">{i.name}</p>
                    <p style={{ color: INK_SOFT, fontSize: "11px" }}>{money(i.price)} c/u</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => onChangeQty(i.id, -1)} className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: BG }}>
                      <Minus size={12} />
                    </button>
                    <span className="w-4 text-center">{i.qty}</span>
                    <button onClick={() => onChangeQty(i.id, 1)} className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: BG }}>
                      <Plus size={12} />
                    </button>
                    <span className="w-16 text-right font-semibold">{money(i.price * i.qty)}</span>
                    <button onClick={() => onRemove(i.id)}>
                      <Trash2 size={14} style={{ color: CHILE }} />
                    </button>
                  </div>
                </div>
              ))
            )}
            {cart.length > 0 && (
              <div className="flex items-center justify-between pt-3 mt-1 font-semibold text-base" style={{ color: TEAL }}>
                <span>TOTAL</span>
                <span>{money(total)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="p-5">
          <button
            onClick={onProceed}
            disabled={cart.length === 0}
            className="w-full py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
            style={{ background: cart.length === 0 ? "#D8D2BC" : TEAL, color: "#FBF8EF" }}
          >
            Continuar al pago
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentModal({ total, onCancel, onConfirm }) {
  const [method, setMethod] = useState("efectivo");
  const [received, setReceived] = useState(String(total));
  const [cashAmt, setCashAmt] = useState(String(total));
  const [cardAmt, setCardAmt] = useState("0");

  const receivedNum = Number(received) || 0;
  const change = Math.max(0, receivedNum - total);
  const cashNum = Number(cashAmt) || 0;
  const cardNum = Number(cardAmt) || 0;
  const mixedRemaining = Math.round((total - cashNum - cardNum) * 100) / 100;

  const canConfirm =
    method === "tarjeta" ||
    (method === "efectivo" && receivedNum >= total) ||
    (method === "mixto" && mixedRemaining === 0 && cashNum >= 0 && cardNum >= 0);

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (method === "efectivo") {
      onConfirm({ method, cash: total, card: 0, received: receivedNum, change });
    } else if (method === "tarjeta") {
      onConfirm({ method, cash: 0, card: total, received: total, change: 0 });
    } else {
      onConfirm({ method, cash: cashNum, card: cardNum, received: total, change: 0 });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(18,17,12,0.5)" }} onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl p-5" style={{ background: CARD }}>
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-display text-base" style={{ color: TEAL }}>COBRAR</h2>
          <button onClick={onCancel}><X size={20} style={{ color: INK_SOFT }} /></button>
        </div>
        <p className="font-mono text-2xl font-semibold mb-4" style={{ color: CHILE }}>{money(total)}</p>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { id: "efectivo", label: "Efectivo", icon: Banknote },
            { id: "tarjeta", label: "Tarjeta", icon: CreditCard },
            { id: "mixto", label: "Mixto", icon: Split },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              className="flex flex-col items-center gap-1.5 py-3 rounded-xl text-xs font-semibold"
              style={{
                background: method === m.id ? TEAL : BG,
                color: method === m.id ? "#FBF8EF" : INK_SOFT,
                border: `1px solid ${method === m.id ? TEAL : "#E3DCC4"}`,
              }}
            >
              <m.icon size={18} />
              {m.label}
            </button>
          ))}
        </div>

        {method === "efectivo" && (
          <div className="flex flex-col gap-2">
            <Field label="Recibido">
              <input
                type="number" min="0" step="0.5"
                value={received}
                onChange={(e) => setReceived(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                style={{ background: BG, border: "1px solid #E3DCC4" }}
              />
            </Field>
            {receivedNum >= total ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg text-sm font-semibold" style={{ background: "#E4EEE3", color: TEAL }}>
                <span>Cambio</span>
                <span className="font-mono">{money(change)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm" style={{ background: "#FBE4DF", color: CHILE }}>
                <AlertTriangle size={14} />
                Falta {money(total - receivedNum)}
              </div>
            )}
          </div>
        )}

        {method === "mixto" && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-3">
              <Field label="Efectivo">
                <input
                  type="number" min="0" step="0.5"
                  value={cashAmt}
                  onChange={(e) => setCashAmt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                  style={{ background: BG, border: "1px solid #E3DCC4" }}
                />
              </Field>
              <Field label="Tarjeta">
                <input
                  type="number" min="0" step="0.5"
                  value={cardAmt}
                  onChange={(e) => setCardAmt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                  style={{ background: BG, border: "1px solid #E3DCC4" }}
                />
              </Field>
            </div>
            {mixedRemaining === 0 ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold" style={{ background: "#E4EEE3", color: TEAL }}>
                <Check size={14} /> Cuadra con el total
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm" style={{ background: "#FBE4DF", color: CHILE }}>
                <AlertTriangle size={14} />
                {mixedRemaining > 0 ? `Faltan ${money(mixedRemaining)}` : `Sobran ${money(-mixedRemaining)}`}
              </div>
            )}
          </div>
        )}

        {method === "tarjeta" && (
          <p className="text-sm px-1 py-2" style={{ color: INK_SOFT }}>Se cobrará el total completo con tarjeta.</p>
        )}

        <button
          onClick={handleConfirm}
          disabled={!canConfirm}
          className="w-full mt-4 py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
          style={{ background: canConfirm ? TEAL : "#D8D2BC", color: "#FBF8EF" }}
        >
          <Check size={17} /> Confirmar venta
        </button>
      </div>
    </div>
  );
}

// ---------- Inventario ----------
function InventarioView({ products, onEdit, onNew }) {
  const sorted = [...products].sort((a, b) => a.stock - b.stock);
  return (
    <div className="px-4 pt-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display text-sm" style={{ color: TEAL }}>PRODUCTOS ({products.length})</h2>
        <button onClick={onNew} className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold" style={{ background: TEAL, color: "#FBF8EF" }}>
          <Plus size={13} /> Nuevo
        </button>
      </div>
      <div className="flex flex-col gap-2">
        {sorted.map((p) => (
          <button key={p.id} onClick={() => onEdit(p)} className="flex items-center justify-between rounded-xl px-4 py-3 text-left" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
            <div className="flex-1">
              <p className="text-sm font-semibold">{p.name}</p>
              <p className="text-xs mt-0.5" style={{ color: INK_SOFT }}>{p.category} · {money(p.price)}{p.barcode ? ` · ${p.barcode}` : ""}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold px-2 py-1 rounded-lg" style={{ background: p.stock <= 5 ? "#FBE4DF" : "#E4EEE3", color: p.stock <= 5 ? CHILE : TEAL }}>
                {p.stock} {p.unit}
              </span>
              <ChevronRight size={16} style={{ color: INK_SOFT }} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductEditor({ product, onCancel, onSave, onDelete }) {
  const [form, setForm] = useState(
    product || { id: uid(), name: "", category: CATEGORIES[0], price: "", stock: "", unit: "pza", barcode: "" }
  );
  const valid = form.name.trim() && Number(form.price) >= 0 && Number(form.stock) >= 0;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" style={{ background: "rgba(18,17,12,0.5)" }} onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-t-3xl p-5 overflow-y-auto" style={{ background: CARD, maxHeight: "90vh" }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base" style={{ color: TEAL }}>{product ? "EDITAR PRODUCTO" : "NUEVO PRODUCTO"}</h2>
          <button onClick={onCancel}><X size={20} style={{ color: INK_SOFT }} /></button>
        </div>

        <div className="flex flex-col gap-3">
          <Field label="Nombre">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: BG, border: "1px solid #E3DCC4" }}
            />
          </Field>
          <Field label="Categoría">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: BG, border: "1px solid #E3DCC4" }}
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <div className="flex gap-3">
            <Field label="Precio">
              <input
                type="number" min="0" step="0.5"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                style={{ background: BG, border: "1px solid #E3DCC4" }}
              />
            </Field>
            <Field label="Existencias">
              <input
                type="number" min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                style={{ background: BG, border: "1px solid #E3DCC4" }}
              />
            </Field>
          </div>
          <Field label="Unidad">
            <input
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="pza, kg, L..."
              className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
              style={{ background: BG, border: "1px solid #E3DCC4" }}
            />
          </Field>
          <Field label="Código de barras (opcional)">
            <div className="flex items-center gap-2">
              <ScanLine size={16} style={{ color: INK_SOFT }} />
              <input
                value={form.barcode || ""}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                placeholder="Escanea aquí o escribe el código"
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none font-mono"
                style={{ background: BG, border: "1px solid #E3DCC4" }}
              />
            </div>
          </Field>
        </div>

        <div className="flex gap-2 mt-5">
          {onDelete && (
            <button onClick={onDelete} className="p-3 rounded-xl" style={{ background: "#FBE4DF" }}>
              <Trash2 size={18} style={{ color: CHILE }} />
            </button>
          )}
          <button
            onClick={() => valid && onSave({ ...form, price: Number(form.price), stock: Number(form.stock) })}
            disabled={!valid}
            className="flex-1 py-3 rounded-xl font-semibold text-sm"
            style={{ background: valid ? TEAL : "#D8D2BC", color: "#FBF8EF" }}
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold" style={{ color: INK_SOFT }}>{label}</span>
      {children}
    </label>
  );
}

// ---------- Historial ----------
function HistorialView({ sales, todaysRevenue, todaysCount }) {
  const methodIcon = { efectivo: Banknote, tarjeta: CreditCard, mixto: Split };
  return (
    <div className="px-4 pt-4">
      <div className="rounded-2xl p-4 mb-4 flex items-center justify-between" style={{ background: TEAL }}>
        <div>
          <p className="text-xs" style={{ color: "#C9D6C9" }}>Hoy</p>
          <p className="font-display text-xl mt-1" style={{ color: MUSTARD }}>{money(todaysRevenue)}</p>
          <p className="text-xs mt-0.5" style={{ color: "#C9D6C9" }}>{todaysCount} {todaysCount === 1 ? "venta" : "ventas"}</p>
        </div>
        <TrendingUp size={28} style={{ color: MUSTARD }} />
      </div>

      <h2 className="font-display text-sm mb-2" style={{ color: TEAL }}>VENTAS RECIENTES</h2>
      <div className="flex flex-col gap-2">
        {sales.length === 0 && <p className="text-center text-sm py-10" style={{ color: INK_SOFT }}>Aún no hay ventas registradas.</p>}
        {sales.slice(0, 40).map((s) => {
          const Icon = methodIcon[s.payment?.method] || Banknote;
          return (
            <div key={s.id} className="rounded-xl px-4 py-3" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
              <div className="flex items-center justify-between">
                <p className="text-xs flex items-center gap-1.5" style={{ color: INK_SOFT }}>
                  <Icon size={13} />
                  {new Date(s.date).toLocaleString("es-MX", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                </p>
                <p className="font-mono font-semibold" style={{ color: TEAL }}>{money(s.total)}</p>
              </div>
              <p className="text-xs mt-1" style={{ color: INK_SOFT }}>{s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Reportes ----------
function ReportesView({ sales, products }) {
  const [periodType, setPeriodType] = useState("semana");
  const [offset, setOffset] = useState(0);

  useEffect(() => setOffset(0), [periodType]);

  const range = useMemo(() => getRange(periodType, offset), [periodType, offset]);

  const periodSales = useMemo(() => {
    return sales.filter((s) => {
      const d = new Date(s.date);
      return d >= range.start && d <= range.end;
    });
  }, [sales, range]);

  const revenue = periodSales.reduce((sum, s) => sum + s.total, 0);
  const ticketCount = periodSales.length;
  const avgTicket = ticketCount > 0 ? revenue / ticketCount : 0;

  const chartData = useMemo(() => {
    const map = {};
    range.buckets.forEach((b) => (map[b.key] = 0));
    periodSales.forEach((s) => {
      const key = new Date(s.date).toDateString();
      if (key in map) map[key] += s.total;
    });
    return range.buckets.map((b) => ({ name: b.label, total: Math.round(map[b.key] * 100) / 100 }));
  }, [periodSales, range]);

  const topProducts = useMemo(() => {
    const counts = {};
    periodSales.forEach((s) => {
      s.items.forEach((i) => {
        if (!counts[i.name]) counts[i.name] = { name: i.name, qty: 0, total: 0 };
        counts[i.name].qty += i.qty;
        counts[i.name].total += i.qty * i.price;
      });
    });
    return Object.values(counts).sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [periodSales]);

  const paymentBreakdown = useMemo(() => {
    let cash = 0, card = 0;
    periodSales.forEach((s) => {
      if (!s.payment) { cash += s.total; return; }
      cash += s.payment.cash || 0;
      card += s.payment.card || 0;
    });
    return { cash, card };
  }, [periodSales]);

  const todayStr = new Date().toDateString();
  const todaysSales = sales.filter((s) => new Date(s.date).toDateString() === todayStr);
  const todaysCash = todaysSales.reduce((sum, s) => sum + (s.payment?.cash ?? s.total), 0);
  const todaysCard = todaysSales.reduce((sum, s) => sum + (s.payment?.card ?? 0), 0);

  return (
    <div className="px-4 pt-4 pb-6">
      <div className="flex rounded-xl p-1 mb-3" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
        {["semana", "mes"].map((p) => (
          <button
            key={p}
            onClick={() => setPeriodType(p)}
            className="flex-1 py-2 rounded-lg text-xs font-semibold capitalize"
            style={{ background: periodType === p ? TEAL : "transparent", color: periodType === p ? "#FBF8EF" : INK_SOFT }}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setOffset((o) => o - 1)} className="p-2 rounded-full" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
          <ChevronLeft size={16} style={{ color: INK_SOFT }} />
        </button>
        <p className="text-sm font-semibold capitalize" style={{ color: INK }}>{range.label}</p>
        <button
          onClick={() => setOffset((o) => Math.min(0, o + 1))}
          disabled={offset === 0}
          className="p-2 rounded-full"
          style={{ background: CARD, border: "1px solid #E3DCC4", opacity: offset === 0 ? 0.4 : 1 }}
        >
          <ChevronRight size={16} style={{ color: INK_SOFT }} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="rounded-2xl p-4" style={{ background: TEAL }}>
          <p className="text-xs" style={{ color: "#C9D6C9" }}>Ingresos</p>
          <p className="font-display text-lg mt-1" style={{ color: MUSTARD }}>{money(revenue)}</p>
        </div>
        <div className="rounded-2xl p-4" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
          <p className="text-xs" style={{ color: INK_SOFT }}>Ticket promedio</p>
          <p className="font-display text-lg mt-1" style={{ color: TEAL }}>{money(avgTicket)}</p>
          <p className="text-xs mt-0.5" style={{ color: INK_SOFT }}>{ticketCount} ventas</p>
        </div>
      </div>

      <div className="rounded-2xl p-4 mb-4" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
        <p className="text-xs font-semibold mb-2" style={{ color: INK_SOFT }}>VENTAS POR DÍA</p>
        <div style={{ width: "100%", height: 160 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E3DCC4" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: INK_SOFT }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: INK_SOFT }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(v) => money(v)}
                contentStyle={{ background: TEAL, border: "none", borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: "#FBF8EF" }}
                itemStyle={{ color: MUSTARD }}
              />
              <Bar dataKey="total" fill={TEAL} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl p-4 mb-4" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: INK_SOFT }}>MÁS VENDIDOS</p>
        {topProducts.length === 0 ? (
          <p className="text-sm text-center py-4" style={{ color: INK_SOFT }}>Sin ventas en este periodo.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {topProducts.map((p, idx) => (
              <div key={p.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="font-mono text-xs w-4" style={{ color: INK_SOFT }}>{idx + 1}</span>
                  {p.name}
                </span>
                <span className="flex items-center gap-3">
                  <span style={{ color: INK_SOFT }} className="text-xs">{p.qty} uds</span>
                  <span className="font-mono font-semibold" style={{ color: TEAL }}>{money(p.total)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl p-4 mb-4" style={{ background: CARD, border: "1px solid #E3DCC4" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: INK_SOFT }}>POR MÉTODO DE PAGO</p>
        <div className="flex gap-3">
          <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: BG }}>
            <Banknote size={16} style={{ color: TEAL }} />
            <div>
              <p className="text-xs" style={{ color: INK_SOFT }}>Efectivo</p>
              <p className="font-mono text-sm font-semibold">{money(paymentBreakdown.cash)}</p>
            </div>
          </div>
          <div className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: BG }}>
            <CreditCard size={16} style={{ color: TEAL }} />
            <div>
              <p className="text-xs" style={{ color: INK_SOFT }}>Tarjeta</p>
              <p className="font-mono text-sm font-semibold">{money(paymentBreakdown.card)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-4" style={{ background: TEAL_DARK }}>
        <p className="text-xs font-semibold mb-3 flex items-center gap-1.5" style={{ color: MUSTARD }}>
          <Wallet size={14} /> CORTE DE CAJA · HOY
        </p>
        <div className="flex gap-3">
          <div className="flex-1">
            <p className="text-xs" style={{ color: "#C9D6C9" }}>Efectivo esperado</p>
            <p className="font-mono text-base font-semibold" style={{ color: "#FBF8EF" }}>{money(todaysCash)}</p>
          </div>
          <div className="flex-1">
            <p className="text-xs" style={{ color: "#C9D6C9" }}>Tarjeta</p>
            <p className="font-mono text-base font-semibold" style={{ color: "#FBF8EF" }}>{money(todaysCard)}</p>
          </div>
        </div>
        <p className="text-xs mt-3" style={{ color: "#C9D6C9" }}>
          Cuenta el efectivo en la caja y compáralo contra este monto antes de cerrar.
        </p>
      </div>
    </div>
  );
}

function Toast({ message }) {
  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 shadow-lg" style={{ background: TEAL, color: "#FBF8EF" }}>
      <Check size={15} style={{ color: MUSTARD }} />
      {message}
    </div>
  );
}
