import type { Agent } from '../types';

/**
 * Offline sample replies so the app can be tried before an API key is added.
 * They follow the same tag format the real model is asked to use.
 */
export function buildDemoReply(args: { text: string; hasImage: boolean; agent?: Agent; userName?: string }): string {
  const name = args.userName?.trim() ? `, ${args.userName.trim()}` : '';
  const intro = `Shishishi! I am running on **demo smoke** right now${name}: no API key is set, so my real brain is still asleep. Open **Settings**, pick a provider and paste your key to wake me up.`;

  if (args.agent) {
    const agent = args.agent;
    return `${intro}

I am **${agent.name}** (${agent.role}). Right now I can only show you how a task plan from me will look. Once my brain is awake, I will build a real plan for whatever you ask.

[[step:Check the map|Open the One Piece page on Wikipedia to check a fact for your task.|open https://en.wikipedia.org/wiki/One_Piece]]
[[step:Save the captain's motto|Copy a line worth remembering to your clipboard.|copy I am gonna be King of the Pirates!]]
[[step:Wake up my real brain|Open Settings, choose a provider and add your API key.]]

Press **Set Sail** and I will run the steps with links and clipboard actions. Steps without an action are yours to tick off.`;
  }

  if (args.hasImage) {
    return `${intro}

I can see your screen now! Here is a taste of how I mark things up:

[[circle:500,470,150|Start here, nakama!]]
[[point:250,250|This corner]]
[[point:750,250|And this one]]

- The **yellow circle** is where I would look first.
- The **red dots** mark the edges of your screen so you can see how pointing works.
- Press **Esc** (or the **Close** button) on the drawing layer to remove my marks. Try the **Draw** button to scribble a blue note of your own.

With a real key, I will read the actual buttons and text on your screen and point at the exact thing you need.`;
  }

  return `${intro}

While you are here, try these:

- Press **📷 See screen**, then ask me about it. I will circle buttons and draw arrows right on top of your apps.
- Open **Nakama** and meet your crew agents. Each one keeps its own memory and its own chat.
- Ask me to *do* something and I will turn it into a task plan with a **⛵ Set Sail** button.

I cannot wait to sail with you for real!`;
}
