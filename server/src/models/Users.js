// plural shim -> re-export User
import * as UserModule from "./User.js";
const User = UserModule.default || UserModule.User;
export { User };
export default User;
