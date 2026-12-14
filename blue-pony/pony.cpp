// Dimensions in model units. +X points toward the nose, Y is up.
enum Finish { porcelain, honey, turquoise, enamel, silver, maple, vermilion, ink, lemon, pearl, pewter };
struct Section { float x,y,z,r,w=0; };
extern "C" {
  __attribute__((import_module("env"),import_name("oval"))) void oval(int finish,float x,float y,float z,float a,float b,float c,float angle);
  __attribute__((import_module("env"),import_name("sweep"))) void sweep(int finish,const Section* p,int count);
  __attribute__((import_module("env"),import_name("suspension"))) void suspension(int x,int z);
  __attribute__((import_module("env"),import_name("sinf"))) float sinf(float);
  __attribute__((import_module("env"),import_name("cosf"))) float cosf(float);
}
template<int N> void carve(int finish,const Section (&path)[N]) { sweep(finish,path,N); }
void egg(int m,float x,float y,float z,float a,float b,float c,float angle=0) {
  oval(m,x,y,z,a,b,c,angle);
}
extern "C" void build() {
  carve(porcelain,{{-1.16f,1.61f,0,.025f},{-1,1.6f,0,.39f,.36f},{-.68f,1.57f,0,.52f,.46f},
    {-.12f,1.49f,0,.49f,.41f},{.43f,1.5f,0,.54f,.46f},{.75f,1.61f,0,.44f,.38f},{.92f,1.66f,0,.04f}});
  carve(porcelain,{{.38f,1.41f,0,.39f},{.5f,1.79f,0,.47f,.39f},{.6f,2.18f,0,.369f,.31f},
    {.68f,2.51f,0,.3f,.27f},{.82f,2.7f,0,.25f}});
  carve(porcelain,{{.49f,2.6f,0,.05f},{.66f,2.64f,0,.31f,.28f},{.91f,2.6f,0,.38f,.315f},
    {1.13f,2.42f,0,.277f,.256f},{1.32f,2.22f,0,.196f,.203f},{1.44f,2.12f,0,.185f,.226f},{1.55f,2.04f,0,.012f}});
  egg(porcelain,1.31f,2.007f,0,.213f,.097f,.18f,-.32f);
  egg(turquoise,-.27f,1.982f,0,.61f,.155f,.445f,-.08f);
  for(int i=-3;i<=3;i++){
    float z=i*.051f;
    carve(i%2?honey:porcelain,{{.92f,2.94f,z,.045f},{.615f,2.89f,z,.084f},{.38f,2.66f,z,.077f},{.272f,2.29f,z,.062f},{.14f,2.015f,z,.014f}});
    carve(porcelain,{{-.94f,1.8f,z,.084f},{-1.2f,1.97f,z,.115f},{-1.38f,1.84f,z,.092f},{-1.41f,1.56f,z,.075f},{-1.52f,1.4f,z,.012f}});
  }
  for(int s=-1;s<=1;s+=2){
    float z=.285f*s;
    // Folded forelegs and hindquarters.
    egg(porcelain,.5f,1.44f,z,.357f,.412f,.21f,-.21f);
    carve(porcelain,{{.51f,1.39f,z,.21f},{.9f,1.25f,z,.17f},{1.04f,1.15f,z,.157f},{.93f,.99f,z,.121f},{.61f,.796f,z,.092f}});
    egg(pewter,.571f,.78f,z,.125f,.094f,.112f,.55f);
    egg(porcelain,-.802f,1.54f,z,.36f,.464f,.203f,-.28f);
    carve(porcelain,{{-.72f,1.43f,z,.2f},{-.63f,1.2f,z,.156f},{-.87f,1.08f,z,.13f},{-1.16f,1.12f,z,.09f}});
    egg(pewter,-1.2f,1.12f,z,.123f,.099f,.109f);
    egg(porcelain,.79f,2.915f,.2f*s,.105f,.202f,.092f,.31f);
    egg(vermilion,.793f,2.95f,.269f*s,.062f,.12f,.025f,.31f);
    egg(ink,1.037f,2.55f,.293f*s,.094f,.054f,.026f,-.46f);
    egg(pearl,1.064f,2.57f,.315f*s,.015f,.014f,.009f);
    egg(vermilion,1.483f,2.135f,.174f*s,.064f,.053f,.035f,-.3f);
    egg(ink,1.5f,2.14f,.201f*s,.028f,.023f,.008f);
    carve(turquoise,{{.63f,2.835f,.274f*s,.036f},{.793f,2.57f,.334f*s,.038f},{1.025f,2.292f,.29f*s,.033f},{1.281f,2.164f,.21f*s,.038f}});
    carve(turquoise,{{.264f,2.326f,.17f*s,.043f},{.56f,2.312f,.308f*s,.043f},{1.024f,2.292f,.29f*s,.043f},{1.33f,2.192f,.218f*s,.042f},{1.48f,2.28f,0,.041f}});
    egg(silver,1.025f,2.29f,.327f*s,.046f,.046f,.017f);
    carve(maple,{{.594f,2.635f,.18f*s,.068f},{.594f,2.635f,.69f*s,.071f},{.594f,2.635f,.704f*s,.003f}});
    egg(lemon,-.284f,1.735f,.425f*s,.477f,.244f,.048f);
    egg(turquoise,-.204f,1.774f,.448f*s,.398f,.346f,.066f,-.28f);
    Section spiral[64];
    for(int j=0;j<64;j++){
      float a=j*.251f,r=.176f-j*.0025f;
      spiral[j]={-.164f+r*cosf(a),1.732f+r*sinf(a),s*(.514f-.28f*r*r),.012f};
    }
    sweep(turquoise,spiral,64);
  }
  for(int i=-1;i<=1;i+=2) {
    egg(silver,-.26f+i*.29f,2.117f-i*.024f,0,.043f,.025f,.043f);
    carve(maple,{{i*.748f,1.444f,-.683f,.002f},{i*.748f,1.444f,-.67f,.061f},{i*.748f,1.444f,.67f,.061f},{i*.748f,1.444f,.683f,.002f}});
    suspension(i,-1);
    suspension(i,1);
  }
}

// Two damped modes about the loaded equilibrium, with progressive travel stops.
float lift,velocity,pitch,spin;
extern "C" void push(float lever) {
  velocity=__builtin_fminf(1.55f,__builtin_fmaxf(0,velocity)+1.15f);
  spin=__builtin_fmaxf(-.5f,__builtin_fminf(.5f,spin+.31f*lever));
}
extern "C" void step(float dt) {
  float stop=__builtin_fmaxf(0,lift-.52f)+__builtin_fminf(0,lift+.29f);
  velocity-=dt*(3.3f*lift+.77f*velocity+48*stop);
  lift+=dt*velocity;
  if(lift>.73f){ lift=.73f; velocity=-.25f*velocity; }
  spin-=dt*(5.4f*pitch+.85f*spin);
  pitch+=dt*spin;
  if(__builtin_fabsf(pitch)>.21f){pitch=__builtin_copysignf(.21f,pitch);spin*=-.25f;}
}
extern "C" float height(){return lift;}
extern "C" float angle(){return pitch;}
extern "C" void settle(){lift=velocity=pitch=spin=0;}
