# Wrathkeepers · Credits

Game direction and review: Cole Lohman. AI assistance was used for code, artwork and writing. Hero portraits, the flagstone texture and hero surface material were created with image generation. The game uses local artwork, not live image requests.

The four playable heroes are assembled in code in `heroes3d.js`. Other modules build the scenery, creatures and effects. Screenshots show the v12 game.

## Included third-party work

- Three.js r180, by the Three.js authors, under the MIT license. The notice is included with the library in `vendor/three/LICENSE` and in the web ZIP as `assets/licenses/Three.js-LICENSE.txt`.
- Kay Lousberg's [KayKit Skeletons](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0): Minion, Rogue and Warrior. CC0; see `assets/licenses/skeletons.txt`.
- Kay Lousberg's [KayKit Dungeon Remastered](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0): mounted torch and large rubble. CC0; see `assets/licenses/dungeon.txt`.

The packer retains selected animations and embeds the models and two surface textures for offline play. The portraits are loaded separately. Third-party notices cover their respective components, not the whole game.
