import { layerClientProtocol } from "@starlight/contracts";

export const layerProtocolPort = (acquire: () => Promise<MessagePort>) =>
  layerClientProtocol(async (receive) => {
    const port = await acquire();
    port.onmessage = ({ data }) => receive(data);
    return port;
  });
