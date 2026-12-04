// import React from "react";
import { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./config/query-client";
import { BrowserRouter } from "react-router-dom";
import './App.css';
import AppInitializer from "./providers/AppInitializer";
import { SocketProvider } from "./providers/SocketProvider";
import { AppearanceProvider } from "./theme";

// Devtools are a development aid only: loaded lazily in dev and left out of the production bundle.
const ReactQueryDevtools = import.meta.env.DEV
	? lazy(() => import("@tanstack/react-query-devtools").then((m) => ({ default: m.ReactQueryDevtools })))
	: null;

ReactDOM.createRoot(document.getElementById("root")!).render(
	// <React.StrictMode>
		<QueryClientProvider client={queryClient}>
			<AppearanceProvider>
				<BrowserRouter>
					<AppInitializer />
					<SocketProvider>
						<App />
					</SocketProvider>
				</BrowserRouter>
				{ReactQueryDevtools && (
					<Suspense fallback={null}>
						<ReactQueryDevtools
							initialIsOpen={false}
							position={'bottom'}
							buttonPosition={'bottom-left'}
						/>
					</Suspense>
				)}
			</AppearanceProvider>
		</QueryClientProvider>
	// </React.StrictMode>
);
