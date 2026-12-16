# Antester — Nebula Orbit

1. Extract this ZIP to a new folder. Leave the old version alone until you’ve tried this one.
2. Open **index.html** from the extracted folder. Open a project to fly from its orbit card into an expanded case study. Select **Back to orbit** or press **Esc** to return to the same place. Scroll from the opening emblem to move the camera around and down the spine. Hollow, tilted rings shape the spine; layers of violet, cyan, rose, and gold particles move at different depths. The lighting changes as each project comes into view. On a phone you can also swipe sideways across the scene. Use the numbered buttons or arrows to jump.
3. Click **Open project** to read about the current project. **Project Index** gives you a static, keyboard-friendly list. The site also respects your system’s reduced-motion setting.
4. To host it the way you did before, stop the previous local server, open PowerShell inside this extracted version’s folder, then start the server and verify that the new Nebula gallery opens at http://127.0.0.1:8080. Run these commands in separate PowerShell windows:

   ```powershell
   npx.cmd http-server . -a 127.0.0.1 -p 8080 -d false --no-dotfiles
   ngrok http http://127.0.0.1:8080
   ```

   Share the ngrok HTTPS address only when you're ready for others to see your contact details. If the tunnel is still running from before, it can pick up the new server at the same port; do not start a second tunnel for the same address. Free ngrok visitors may still see the Visit Site screen.

**Files:** index.html has your text; style.css sets the design; orbit.js draws the spine, places project art, and connects the camera to the scroll. Project images are original illustrations, not prototype screenshots. The site uses no outside assets, APIs, or animation dependencies.
