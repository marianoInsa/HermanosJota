import React, { Suspense, lazy, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import ProductDetail from "./components/ProductDetail";
import CarritoLateral from "./components/CarritoLateral";
import Producto from "./pages/Productos";
import ToastContainer from "./components/ToastContainer";
import useToast from "./hooks/useToast";
import ProtectedRoute from "./components/ProtectedRoute";
import ScrollManager from "./components/ScrollManager";
import ChatWidget from "./components/ChatWidget";
import { CarritoProvider } from "./context/CarritoContext";
import { AuthProvider } from "./context/AuthContext";

import './styles/Theme.css';

const PerfilUsuario = lazy(() => import("./pages/PerfilUsuario"));
const MisComprasUsuario = lazy(() => import("./pages/MisComprasUsuario"));
const Contacto = lazy(() => import("./pages/Contacto"));
const Carrito = lazy(() => import("./pages/Carrito"));
const AdminPage = lazy(() => import("./pages/Admin"));
const AdminProductForm = lazy(() => import("./components/AdminProductForm"));
const AdminComprasList = lazy(() => import("./components/AdminCompras"));
const NotFound = lazy(() => import("./components/Notfound"));
const Checkout = lazy(() => import("./components/Checkout"));
const ConfirmacionCompra = lazy(() => import("./pages/ComfirmacionCompra"));
const AdminDetalleCompra = lazy(() => import("./components/AdminDetalleCompra"));
const DetalleCompraUsuario = lazy(() => import("./components/DetalleCompraUsuario"));

const ROUTE_TITLES = [
  { exact: true, path: "/", title: "Inicio | Hermanos Jota" },
  { exact: true, path: "/productos", title: "Productos | Hermanos Jota" },
  { exact: false, path: "/ProductDetail", title: "Detalle de Producto | Hermanos Jota" },
  { exact: true, path: "/contacto", title: "Contacto | Hermanos Jota" },
  { exact: true, path: "/carrito", title: "Carrito | Hermanos Jota" },
  { exact: true, path: "/checkout", title: "Checkout | Hermanos Jota" },
  { exact: true, path: "/confirmacion-compra", title: "Confirmación de Compra | Hermanos Jota" },
  { exact: true, path: "/profile", title: "Mi Perfil | Hermanos Jota" },
  { exact: true, path: "/mis-compras", title: "Mis Compras | Hermanos Jota" },
  { exact: false, path: "/mis-compras/", title: "Detalle de Compra | Hermanos Jota" },
  { exact: false, path: "/admin", title: "Admin | Hermanos Jota" },
];

function RouteTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    const match = ROUTE_TITLES.find((entry) =>
      entry.exact ? pathname === entry.path : pathname.startsWith(entry.path)
    );
    document.title = match ? match.title : "Hermanos Jota";
  }, [pathname]);

  return null;
}

function App() {
  const { toasts, showToast, removeToast } = useToast();

  return (
    <AuthProvider>
      <CarritoProvider>
        <Router>
          <ScrollManager />
          <RouteTitleUpdater />
          <ToastContainer toasts={toasts} removeToast={removeToast} />
          
          <Header />
          <CarritoLateral />
          
          <Suspense fallback={<main className="cargando-vista"><p>Cargando...</p></main>}>
          <Routes>
            <Route path="/" element={<Home />} />
            
            <Route
              path="/carrito"
              element={
                  <Carrito />
              }
            />
            <Route path="/checkout" element={<Checkout />} />
            
            <Route 
              path="/confirmacion-compra" 
              element={
                <ProtectedRoute>
                  <ConfirmacionCompra />
                </ProtectedRoute>
              } 
            />
            
            <Route path="/productos" element={<Producto showToast={showToast} />} />
            <Route path="/contacto" element={<Contacto />} />
            
            <Route
              path="/ProductDetail/:id"
              element={<ProductDetail showToast={showToast} />}
            />
            
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <PerfilUsuario />
                </ProtectedRoute>
              }
            />

            <Route
              path="/mis-compras"
              element={
                <ProtectedRoute>
                  <MisComprasUsuario />
                </ProtectedRoute>
              }
            />

            <Route
              path="/mis-compras/:id"
              element={
                <ProtectedRoute>
                  <DetalleCompraUsuario />
                </ProtectedRoute>
              }
            />
          

            {/* Rutas de administración */}
            <Route
              path="/admin/crear-producto"
              element={
                <ProtectedRoute adminOnly>
                  <AdminProductForm showToast={showToast} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/editar-producto/:id"
              element={
                <ProtectedRoute adminOnly>
                  <AdminProductForm editMode={true} showToast={showToast} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ver-compras/"
              element={
                <ProtectedRoute adminOnly>
                  <AdminComprasList editMode={true} showToast={showToast} />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin/detalle-compra/:id"
              element={
                <ProtectedRoute adminOnly>
                  <AdminDetalleCompra />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminPage showToast={showToast} />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          
          <ChatWidget />
          <Footer />
        </Router>
      </CarritoProvider>
    </AuthProvider>
  );
}

export default App;
