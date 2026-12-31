import { StrictMode, Suspense, lazy, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "./index.css";
import { Layout } from "./components/Layout";
import { AudioProvider } from "./lib/audio/AudioProvider";
import { ConfigProvider } from "./lib/config";
import { ToastProvider } from "./lib/toast";
import { Spinner } from "./components/ui";
import { api } from "./lib/api";
import { TRAINING_IDS } from "./lib/trainings";
import Home from "./pages/Home";
import Login from "./pages/Login";

const Capture = lazy(() => import("./pages/Capture"));
const CaseView = lazy(() => import("./pages/CaseView"));
const Library = lazy(() => import("./pages/Library"));
const Train = lazy(() => import("./pages/Train"));
const Drill = lazy(() => import("./pages/Drill"));
const Photos = lazy(() => import("./pages/Photos"));
const Training = lazy(() => import("./pages/Training"));
const Trainings = lazy(() => import("./pages/Trainings"));
const Atlas = lazy(() => import("./pages/Atlas"));
const CountryPage = lazy(() => import("./pages/CountryPage"));
const Clues = lazy(() => import("./pages/Clues"));
const Guides = lazy(() => import("./pages/Guides"));
const Settings = lazy(() => import("./pages/Settings"));
const Maps = lazy(() => import("./pages/Maps"));
const MapDetail = lazy(() => import("./pages/MapDetail"));
const Start = lazy(() => import("./pages/Start"));
const Usage = lazy(() => import("./pages/Usage"));
const NotFound = lazy(() => import("./pages/NotFound"));

function Loading() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-haze">
      <Spinner className="size-6 text-sun" />
    </div>
  );
}

function App() {
  const [auth, setAuth] = useState<"checking" | "ok" | "login">("checking");
  useEffect(() => {
    api
      .auth()
      .then((a) => setAuth(a.required && !a.authed ? "login" : "ok"))
      .catch(() => setAuth("ok"));
    const h = () => setAuth("login");
    window.addEventListener("gt:auth-required", h);
    return () => window.removeEventListener("gt:auth-required", h);
  }, []);
  if (auth === "checking") return <Loading />;
  if (auth === "login") return <Login onDone={() => location.reload()} />;
  return (
    <ConfigProvider>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/train/play" element={<Train />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="train" element={<Train />} />
            <Route path="drill" element={<Drill />} />
            <Route path="photos" element={<Photos />} />
            <Route path="trainings" element={<Trainings />} />
            {TRAINING_IDS.flatMap((id) =>
              [id, `${id}/:mode`, `${id}/:mode/:step`].map((path) => <Route key={path} path={path} element={<Training key={id} id={id} />} />),
            )}
            <Route path="capture" element={<Capture />} />
            <Route path="capture/:id" element={<Capture />} />
            <Route path="cases" element={<Library />} />
            <Route path="cases/:id" element={<CaseView />} />
            <Route path="atlas" element={<Atlas />} />
            <Route path="atlas/:code" element={<CountryPage />} />
            <Route path="clues" element={<Clues />} />
            <Route path="guides" element={<Guides />} />
            <Route path="guides/:slug" element={<Guides />} />
            <Route path="maps" element={<Maps />} />
            <Route path="maps/:id" element={<MapDetail />} />
            <Route path="start" element={<Start />} />
            <Route path="settings" element={<Settings />} />
            <Route path="settings/usage" element={<Usage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </ConfigProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AudioProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AudioProvider>
    </BrowserRouter>
  </StrictMode>,
);
