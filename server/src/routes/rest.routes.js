import { Router } from "express";
import { chatText, chatVoice } from '../controllers/chatController.js'
;import { upload } from "../middlewares/upload.js";

const router = Router();

router.post("/chat", chatText);
router.post("/voice", upload.single("audio"), chatVoice);

export default router;
