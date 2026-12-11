// const express = require("express");
// const router = express.Router();
// const threatController = require("../controllers/threatsController");

// // Threat CRUD
// router.get("/threats", threatController.getThreats);
// router.get("/threats/:id", threatController.getThreatById);
// router.post("/threats", threatController.createThreat);
// router.put("/threats/:id", threatController.updateThreat);
// router.delete("/threats/:id", threatController.deleteThreat);

// // Categories
// router.get("/categories", threatController.getCategories);

// module.exports = router;



const express = require("express");
const router = express.Router();
const upload = require("../middlewares/upload");
const threatController = require("../controllers/threatsController");

// CRUD routes
router.get("/threats", threatController.getThreats);
router.get("/threats/:id", threatController.getThreatById);
router.post(
  "/threats",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
    { name: "pdf", maxCount: 1 },
  ]),
  threatController.createThreat
);
router.put(
  "/threats/:id",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "video", maxCount: 1 },
    { name: "pdf", maxCount: 1 },
  ]),
  threatController.updateThreat
);
router.delete("/threats/:id", threatController.deleteThreat);
router.get("/categories", threatController.getCategories);

module.exports = router;
