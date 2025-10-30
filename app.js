// ===============================
//  Import Required Modules
// ===============================
const express = require("express");
const path = require("path");
const { engine } = require("express-handlebars");

// ===============================
//  Initialize App
// ===============================
const app = express();
const port = process.env.PORT || 3000;

// ===============================
//  Middleware Setup
// ===============================

// Serve static files from /public folder
app.use(express.static(path.join(__dirname, "public")));

// Parse form data and JSON bodies
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ===============================
//  Configure Handlebars
// ===============================
app.engine(
  ".hbs",
  engine({
    extname: ".hbs",
    defaultLayout: "main",
    layoutsDir: path.join(__dirname, "views/layouts"),
    partialsDir: path.join(__dirname, "views/partials"),
    helpers: {
      // Helper to convert empty service_fee to "0"
      serviceFee: function (fee) {
        return fee && fee.trim() !== "" ? fee : "0";
      },

      // Helper to highlight rows with missing service_fee
      highlightRow: function (fee, options) {
        if (!fee || fee.trim() === "") {
          return `<tr style="background-color:#f1c0ed;">${options.fn(this)}</tr>`;
        } else {
          return `<tr>${options.fn(this)}</tr>`;
        }
      },
    },
  })
);

app.set("view engine", ".hbs");
app.set("views", path.join(__dirname, "views"));

// ===============================
//  Async Airbnb Data Loader
// ===============================

// Loads Airbnb data in chunks from a public GitHub CDN
async function getAirbnbData() {
  const base = "https://cdn.jsdelivr.net/gh/Lazy-coder-17/Asn2--Airbnb-Data/";
  const indexUrl = base + "index.json";

  const index = await (await fetch(indexUrl)).json();
  const parts = await Promise.all(
    index.parts.map((file) => fetch(base + file).then((r) => r.json()))
  );

  // Merge all small files into one large array
  return parts.flat();
}

// ===============================
//  ROUTES
// ===============================

// Home route
app.get("/", (req, res) => {
  res.render("index", { title: "Express Airbnb App" });
});

// Example test route
app.get("/users", (req, res) => {
  res.send("respond with a resource");
});

// ===============================
//  Dynamic Route: View by Index
// ===============================
app.get("/data/:index", async (req, res) => {
  const idx = parseInt(req.params.index);
  const airbnbData = await getAirbnbData();

  if (!isNaN(idx) && idx >= 0 && idx < airbnbData.length) {
    const property = airbnbData[idx];
    res.render("allData", {
      title: `Property ${idx}`,
      property,
      index: idx,
    });
  } else {
    res.status(400).render("error", {
      title: "Invalid Index",
      message: "Invalid index! Please enter a valid number.",
    });
  }
});

// ===============================
//  Search by ID
// ===============================
app.get("/search/id", (req, res) => {
  res.render("searchById", { title: "Search by Property ID" });
});

app.get("/search/id/result", async (req, res) => {
  const airbnbData = await getAirbnbData();
  const propertyId = req.query.propertyId?.trim();
  const property = airbnbData.find((item) => item.id === propertyId);

  if (property) {
    res.render("searchByIdResult", {
      title: "Search Result",
      property,
      searchId: propertyId,
    });
  } else {
    res.render("error", {
      title: "Not Found",
      message: `No property found with ID: ${propertyId}`,
    });
  }
});

// ===============================
//  Search by Name
// ===============================
app.get("/search/name", (req, res) => {
  res.render("searchByName", { title: "Search by Name" });
});

app.get("/search/name/result", async (req, res) => {
  const airbnbData = await getAirbnbData();
  const searchName = req.query.name?.trim().toLowerCase();

  const matchedProperties = airbnbData.filter((item) =>
    item.NAME?.toLowerCase().includes(searchName)
  );

  if (matchedProperties.length > 0) {
    res.render("searchByNameResult", {
      title: "Search Result",
      properties: matchedProperties,
      searchName,
    });
  } else {
    res.render("error", {
      title: "No Results",
      message: `No properties found matching "${searchName}".`,
    });
  }
});

// ===============================
//  View All Airbnb Data
// ===============================
app.get("/viewData", async (req, res) => {
  const airbnbData = await getAirbnbData();

  // If data too large, display only top 100 records
  const limitedData = airbnbData.slice(0, 100);

  res.render("viewData", {
    title: "All Airbnb Listings",
    properties: limitedData,
  });
});

// ===============================
//  Step 9: Cleaned Data (remove empty service_fee)
// ===============================
app.get("/viewData/clean", async (req, res) => {
  const airbnbData = await getAirbnbData();
  const cleanedData = airbnbData.filter(
    (item) => item["service fee"] && item["service fee"].trim() !== ""
  );

  res.render("viewDataClean", {
    title: "Cleaned Airbnb Data",
    airbnbData: cleanedData,
  });
});

// ===============================
//  Step 10: Highlight missing service_fee
// ===============================
app.get("/viewData/highlight", async (req, res) => {
  const airbnbData = await getAirbnbData();
  res.render("viewDataHighlight", {
    title: "Airbnb Listings (Service Fee Highlighted)",
    airbnbData,
  });
});

// ===============================
//  Step 11: Search by Price Range
// ===============================
app.get("/viewData/price", (req, res) => {
  res.render("priceForm", { title: "Search by Price Range" });
});

app.post("/viewData/price/result", async (req, res) => {
  const airbnbData = await getAirbnbData();
  let minPrice = req.body.minPrice?.trim();
  let maxPrice = req.body.maxPrice?.trim();

  if (!minPrice || !maxPrice || isNaN(minPrice) || isNaN(maxPrice)) {
    return res.render("error", {
      title: "Invalid Input",
      message: "Please enter valid numeric values for Min and Max price.",
    });
  }

  minPrice = parseFloat(minPrice);
  maxPrice = parseFloat(maxPrice);

  const filteredProperties = airbnbData.filter((item) => {
    const priceNum = parseFloat(item.price.replace(/[$,]/g, ""));
    return priceNum >= minPrice && priceNum <= maxPrice;
  });

  res.render("priceResult", {
    title: `Properties between $${minPrice} and $${maxPrice}`,
    properties: filteredProperties,
    minPrice,
    maxPrice,
  });
});

// ===============================
//  404 Error Handler
// ===============================
app.use((req, res) => {
  res.status(404).render("error", {
    title: "Error",
    message: "Wrong Route or Page Not Found!",
  });
});

// ===============================
//  Start the Server
// ===============================
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
