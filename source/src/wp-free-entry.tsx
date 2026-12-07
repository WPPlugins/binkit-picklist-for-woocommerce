import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import type { FreePicklistConfig, OrderRecord } from '../core/picklist-types';
import { FreeWorkbench } from './components/FreeWorkbench';

interface WpFreeBootPayload {
  restUrl: string;
  nonce: string;
  version: string;
  settings?: Partial<FreePicklistConfig>;
}

function WpFreeBootstrap({ boot }: { boot: WpFreeBootPayload }) {
  const [orders, setOrders] = useState<OrderRecord[] | null>(null);
  const [error, setError] = useState<string>('');

  const loadOrders = useCallback(() => {
    setError('');
    const ordersUrl = `${boot.restUrl}orders${boot.restUrl.includes('?') ? '&' : '?'}limit=50`;
    fetch(ordersUrl, {
      headers: { 'X-WP-Nonce': boot.nonce }
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: { orders?: OrderRecord[] }) => {
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      })
      .catch((err) => {
        console.error('Failed loading WooCommerce orders via binkit/v1/orders:', err);
        setError(
          'Could not load orders from WooCommerce REST API. Verify manage_woocommerce capability and retry.'
        );
      });
  }, [boot.nonce, boot.restUrl]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (error) {
    return (
      <div className="binkit-root is-wp-embedded" style={{ padding: 24 }}>
        <p className="bk-field-error" role="alert">
          {error}
        </p>
        <button
          type="button"
          className="bk-btn"
          onClick={loadOrders}
          style={{ width: 'fit-content', marginTop: 8 }}
        >
          Retry loading orders
        </button>
      </div>
    );
  }

  if (orders === null) {
    return (
      <div className="binkit-root is-wp-embedded" style={{ padding: 24 }}>
        <p className="bk-field-hint">Loading WooCommerce orders…</p>
      </div>
    );
  }

  return (
    <FreeWorkbench
      initialOrders={orders}
      initialSettings={boot.settings}
      wpRestConfig={{ restUrl: boot.restUrl, nonce: boot.nonce }}
      onReloadOrders={loadOrders}
    />
  );
}

const mountEl = document.getElementById('binkit-admin-root');
if (mountEl) {
  const win = window as unknown as { BINKIT_WP_BOOT?: WpFreeBootPayload };
  const boot = win.BINKIT_WP_BOOT ?? {
    restUrl: '/wp-json/binkit/v1/',
    nonce: '',
    version: '0.1.0'
  };
  createRoot(mountEl).render(
    <React.StrictMode>
      <WpFreeBootstrap boot={boot} />
    </React.StrictMode>
  );
}
