
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

export default function DashboardPage() {
  const router = useRouter();

  const [listings, setListings] = useState([]);
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adError, setAdError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    setError("");
    setAdError("");

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      router.push("/login");
      setLoading(false);
      return;
    }

    const userId = userData.user.id;

    const { data: listingData, error: listingError } =
      await supabase
        .from("listings")
        .select("id, title, price, currency, city, status, created_at")
        .eq("seller_id", userId)
        .order("created_at", { ascending: false });

    if (listingError) {
      setError(listingError.message);
    } else {
      setListings(listingData || []);
    }

    const { data: adData, error: adsError } =
      await supabase
        .from("featured_ads")
        .select(`
          id,
          listing_id,
          start_at,
          expires_at,
          status,
          amount,
          payment_status,
          created_at
        `)
        .eq("requested_by", userId)
        .order("created_at", { ascending: false });

    if (adsError) {
      setAdError(adsError.message);
    } else {
      setAds(adData || []);
    }

    setLoading(false);
  }

  async function deleteProduct(item) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${item.title}"?`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      setError("Please log in again.");
      setDeletingId(null);
      return;
    }

    const { error: deleteError } = await supabase
      .from("listings")
      .delete()
      .eq("id", item.id)
      .eq("seller_id", userData.user.id);

    if (deleteError) {
      setError(deleteError.message);
    } else {
      setListings((current) =>
        current.filter((listing) => listing.id !== item.id)
      );
      alert("Product deleted successfully!");
    }

    setDeletingId(null);
  }

  function formatDate(date) {
    if (!date) return "Not available";

    return new Date(date).toLocaleString();
  }

  function getPromotionTime(ad) {
    const now = Date.now();
    const start = new Date(ad.start_at).getTime();
    const expiry = new Date(ad.expires_at).getTime();

    if (ad.status === "rejected") {
      return {
        label: "Advertisement rejected",
        color: "#dc2626"
      };
    }

    if (ad.status === "pending") {
      return {
        label: "Waiting for admin approval",
        color: "#b45309"
      };
    }

    if (ad.status === "expired" || expiry <= now) {
      return {
        label: "Promotion expired",
        color: "#dc2626"
      };
    }

    if (ad.status !== "approved") {
      return {
        label: "Not currently active",
        color: "#6b7280"
      };
    }

    if (start > now) {
      const daysUntilStart = Math.ceil(
        (start - now) / (1000 * 60 * 60 * 24)
      );

      return {
        label: `Starts in ${daysUntilStart} day${daysUntilStart === 1 ? "" : "s"}`,
        color: "#2563eb"
      };
    }

    const daysRemaining = Math.ceil(
      (expiry - now) / (1000 * 60 * 60 * 24)
    );

    return {
      label: `${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining`,
      color: "#15803d"
    };
  }

  const activeCount = listings.filter(
    (item) => item.status === "active"
  ).length;

  const pendingCount = listings.filter(
    (item) => item.status === "pending"
  ).length;

  const rejectedCount = listings.filter(
    (item) => item.status === "rejected"
  ).length;

  const totalAdPayments = ads
    .filter((ad) => ad.payment_status === "paid")
    .reduce((total, ad) => total + Number(ad.amount || 0), 0);

  const listingMap = Object.fromEntries(
    listings.map((item) => [item.id, item])
  );

  return (
    <main style={{
      maxWidth: "1000px",
      margin: "auto",
      padding: "20px"
    }}>
      <h1>Seller Dashboard</h1>

      <p>Manage your products and marketplace activity.</p>

      <p>
        <Link href="/">← Back to Home</Link>
      </p>

      <hr />

      <h2>Overview</h2>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
        gap: "12px",
        margin: "20px 0"
      }}>
        <div style={{
          background: "#e0f2fe",
          padding: "15px",
          borderRadius: "8px"
        }}>
          <h3>{listings.length}</h3>
          <p>Total Listings</p>
        </div>

        <div style={{
          background: "#dcfce7",
          padding: "15px",
          borderRadius: "8px"
        }}>
          <h3>{activeCount}</h3>
          <p>Active</p>
        </div>

        <div style={{
          background: "#fef3c7",
          padding: "15px",
          borderRadius: "8px"
        }}>
          <h3>{pendingCount}</h3>
          <p>Pending</p>
        </div>

        <div style={{
          background: "#fee2e2",
          padding: "15px",
          borderRadius: "8px"
        }}>
          <h3>{rejectedCount}</h3>
          <p>Rejected</p>
        </div>
      </div>

      <Link
        href="/listings/new"
        style={{
          display: "inline-block",
          padding: "12px 18px",
          background: "#166534",
          color: "white",
          borderRadius: "6px",
          textDecoration: "none"
        }}
      >
        + Add New Product
      </Link>

      <hr style={{ margin: "25px 0" }} />

      <h2>My Advertisement & Payment History</h2>

      <div style={{
        background: "#e0f2fe",
        padding: "15px",
        borderRadius: "8px",
        margin: "15px 0"
      }}>
        <h3>{totalAdPayments} ETB</h3>
        <p>Total Paid Advertisement Fees</p>
      </div>

      {loading && <p>Loading your advertisement history...</p>}

      {adError && (
        <p style={{ color: "red" }}>
          Advertisement History Error: {adError}
        </p>
      )}

      {!loading && !adError && ads.length === 0 && (
        <p>You have not submitted any advertisement requests yet.</p>
      )}

      {!loading && ads.map((ad) => {
        const product = listingMap[ad.listing_id];
        const promotionTime = getPromotionTime(ad);

        return (
          <div
            key={ad.id}
            style={{
              border: "1px solid #ddd",
              borderRadius: "8px",
              padding: "15px",
              marginBottom: "15px"
            }}
          >
            <h3>
              {product ? product.title : "Advertisement"}
            </h3>

            <p>
              Advertisement Fee: <strong>{ad.amount} ETB</strong>
            </p>

            <p>
              Payment Status:{" "}
              <strong style={{
                color:
                  ad.payment_status === "paid"
                    ? "#15803d"
                    : "#b45309"
              }}>
                {ad.payment_status}
              </strong>
            </p>

            <p>
              Advertisement Status:{" "}
              <strong>{ad.status}</strong>
            </p>

            <div style={{
              background: "#f3f4f6",
              padding: "12px",
              borderRadius: "6px",
              margin: "12px 0"
            }}>
              <p style={{ margin: 0 }}>
                Promotion Time Remaining:
              </p>

              <strong style={{
                color: promotionTime.color,
                fontSize: "17px"
              }}>
                {promotionTime.label}
              </strong>
            </div>

            <p>
              Request Date: {formatDate(ad.created_at)}
            </p>

            <p>
              Promotion Starts: {formatDate(ad.start_at)}
            </p>

            <p>
              Promotion Expires: {formatDate(ad.expires_at)}
            </p>

            {product && (
              <Link
                href={`/product/${ad.listing_id}`}
                style={{
                  display: "inline-block",
                  padding: "8px 15px",
                  background: "#2563eb",
                  color: "white",
                  borderRadius: "6px",
                  textDecoration: "none",
                  marginTop: "8px"
                }}
              >
                View Product
              </Link>
            )}
          </div>
        );
      })}

      <hr style={{ margin: "25px 0" }} />

      <h2>My Listings</h2>

      {loading && <p>Loading your products...</p>}

      {error && (
        <p style={{ color: "red" }}>
          Error: {error}
        </p>
      )}

      {!loading && !error && listings.length === 0 && (
        <p>You have not posted any products yet.</p>
      )}

      {listings.map((item) => (
        <div
          key={item.id}
          style={{
            border: "1px solid #ddd",
            borderRadius: "8px",
            padding: "15px",
            marginBottom: "12px"
          }}
        >
          <h3>{item.title}</h3>

          <p>
            Price: {item.price} {item.currency || "ETB"}
          </p>

          <p>
            City: {item.city || "Not provided"}
          </p>

          <p>
            Status: <strong>{item.status}</strong>
          </p>

          <div style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginTop: "12px"
          }}>
            <Link
              href={`/product/${item.id}`}
              style={{
                padding: "8px 15px",
                background: "#e5e7eb",
                color: "#111827",
                borderRadius: "6px",
                textDecoration: "none"
              }}
            >
              View Product
            </Link>

            <Link
              href={`/listings/edit/${item.id}`}
              style={{
                padding: "8px 15px",
                background: "#2563eb",
                color: "white",
                borderRadius: "6px",
                textDecoration: "none"
              }}
            >
              Edit Product
            </Link>

            <button
              onClick={() => deleteProduct(item)}
              disabled={deletingId === item.id}
              style={{
                padding: "8px 15px",
                background: "#dc2626",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                opacity: deletingId === item.id ? 0.6 : 1
              }}
            >
              {deletingId === item.id ? "Deleting..." : "Delete Product"}
            </button>
          </div>
        </div>
      ))}

      <button
        onClick={loadDashboard}
        disabled={loading || deletingId !== null}
        style={{
          padding: "10px 15px",
          marginTop: "15px",
          cursor: "pointer"
        }}
      >
        {loading ? "Refreshing..." : "Refresh Dashboard"}
      </button>
    </main>
  );
}
