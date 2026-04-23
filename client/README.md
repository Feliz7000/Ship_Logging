# 🛰️ SENTINEL-X | Command & Control Hub

This is the frontend interface for the SENTINEL-X system, providing a high-fidelity dashboard for vessel monitoring and patrol management on the **INS Vikrant**.

## 🌲 Project Structure

- `src/pages/`: Core dashboard views (Admin, Officer).
- `src/components/`: Reusable "Rugged UI" elements.
- `src/hooks/`: Custom state and data fetching logic.
- `public/`: Static mission assets.

## 🎨 Design Language: "Rugged System"

The UI uses a custom theme configured in `tailwind.config.js` to reflect a military/industrial aesthetic:
- **Neon Cyan (`#00f3ff`):** Primary data highlight and active states.
- **Neon Amber:** Warning states and modified data indicators.
- **Defence 900/800:** Deep charcoal and graphite backgrounds for low-light bridge environments.

## 🛠️ Development

### **Environment Setup**
Ensure the backend hub is running at `http://localhost:8000`.

### **Install Dependencies**
```bash
npm install
```

### **Start Transmission**
```bash
npm run dev
```

### **Build System**
```bash
npm run build
```

## 🔒 Security Features
- **Real-time Polling:** Automatically refreshes operational logs every 5 seconds to ensure zero latency in monitoring.
- **Supervisor Verification:** Log edits require supervisor authorization and are instantly flagged in the UI with a `[MODIFIED]` status.
- **Audit Hash Visibility:** Direct display of `SHA-256` evidence hashes for manual verification if required.

---

*Operational Status: **CONNECTED***
