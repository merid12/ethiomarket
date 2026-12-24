
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

export default function NewListingPage() {
  const [categories, setCategories] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [image, setImage] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadCategories() {
      const { data, error } = await supabase
        .from("categories")
        .select("id, name")
        .order("name");

      if (error) {
        setMessage(error.message);
      } else {
        setCategories(data || []);
      }
    }

    loadCategories();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in before posting a listing.");
      }

      const { data: listing, error: listingError } = await supabase
        .from("listings")
        .insert({
          seller_id: user.id,
          category_id: categoryId,
          title,
          description,
          price: Number(price),
          currency: "ETB",
          city,
          status: "pending"
        })
        .select()
        .single();

      if (listingError) throw listingError;

      if (image) {
        const safeName = image.name.replace(
          /[^a-zA-Z0-9.-]/g, "-"
        );

        const imagePath =
          `${user.id}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("listing-images")
          .upload(imagePath, image);

        if (uploadError) {
          throw new Error(
            "Listing created, but image upload failed: " +
            uploadError.message
          );
        }

        const { data: publicData } = supabase.storage
          .from("listing-images")
          .getPublicUrl(imagePath);

        const { error: imageError } = await supabase
          .from("listing_images")
          .insert({
            listing_id: listing.id,
            image_url: publicData.publicUrl
          });

        if (imageError) {
          throw new Error(
            "Listing created, but saving its image record failed: " +
            imageError.message
          );
        }
      }

      setMessage("Listing submitted successfully! It is awaiting approval.");
      setTitle("");
      setDescription("");
      setPrice("");
      setCity("");
      setCategoryId("");
      setImage(null);

      e.target.reset();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{
      maxWidth: "600px",
      margin: "40px auto",
      padding: "20px",
      fontFamily: "Arial",
      background: "#f1f5f2",
      minHeight: "100vh"
    }}>
      <form onSubmit={handleSubmit} style={{
        background: "white",
        padding: "25px",
        borderRadius: "12px"
      }}>
        <h1 style={{ color: "#123b2c" }}>
          Add Your Listing
        </h1>

        <p>Advertise your product on EthioMarket.</p>

        <label>Product title</label>
        <input
          required
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Enter product name"
          style={field}
        />

        <label>Category</label>
        <select
          required
          value={categoryId}
          onChange={e => setCategoryId(e.target.value)}
          style={field}
        >
          <option value="">Choose category</option>
          {categories.map(category => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <label>Description</label>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Describe your product"
          style={{...field, minHeight: "100px"}}
        />

        <label>Price (ETB)</label>
        <input
          required
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={e => setPrice(e.target.value)}
          placeholder="Enter price"
          style={field}
        />

        <label>City</label>
        <input
          required
          value={city}
          onChange={e => setCity(e.target.value)}
          placeholder="e.g. Addis Ababa"
          style={field}
        />

        <label>Product photo</label>
        <input
          type="file"
          accept="image/*"
          onChange={e => setImage(e.target.files[0] || null)}
          style={field}
        />

        <button disabled={loading} style={button}>
          {loading ? "Submitting..." : "Submit Listing"}
        </button>

        {message && (
          <p style={{marginTop: "15px"}}>
            {message}
          </p>
        )}

        <p>
          <a href="/">Back to homepage</a>
        </p>
      </form>
    </main>
  );
}

const field = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  margin: "10px 0 18px",
  border: "1px solid #ddd",
  borderRadius: "7px"
};

const button = {
  width: "100%",
  padding: "14px",
  background: "#123b2c",
  color: "white",
  border: 0,
  borderRadius: "7px",
  cursor: "pointer"
};

